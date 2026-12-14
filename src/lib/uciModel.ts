import { PASS_MARK, UciStudentRecord } from './uciData';

export type PredictionMode = 'early' | 'with_grades';

export interface FeatureSpec {
  key: keyof UciStudentRecord;
  label: string;
  type: 'number' | 'binary';
  positiveCategory?: string;
}

const BASE_FEATURES: FeatureSpec[] = [
  { key: 'studytime', label: 'Weekly study time (1-4)', type: 'number' },
  { key: 'failures', label: 'Past class failures', type: 'number' },
  { key: 'absences', label: 'Absences', type: 'number' },
  { key: 'higher', label: 'Wants higher education', type: 'binary', positiveCategory: 'yes' },
  { key: 'goout', label: 'Going out with friends', type: 'number' },
  { key: 'Medu', label: 'Mother education', type: 'number' },
  { key: 'Fedu', label: 'Father education', type: 'number' },
  { key: 'Walc', label: 'Weekend alcohol', type: 'number' },
  { key: 'Dalc', label: 'Workday alcohol', type: 'number' },
  { key: 'freetime', label: 'Free time after school', type: 'number' },
  { key: 'health', label: 'Health status', type: 'number' },
  { key: 'age', label: 'Age', type: 'number' },
  { key: 'famsup', label: 'Family support', type: 'binary', positiveCategory: 'yes' },
  { key: 'schoolsup', label: 'Extra school support', type: 'binary', positiveCategory: 'yes' },
  { key: 'internet', label: 'Internet at home', type: 'binary', positiveCategory: 'yes' },
  { key: 'paid', label: 'Extra paid classes', type: 'binary', positiveCategory: 'yes' },
  { key: 'activities', label: 'Extracurricular activities', type: 'binary', positiveCategory: 'yes' },
  { key: 'sex', label: 'Sex (F=1, M=0)', type: 'binary', positiveCategory: 'F' },
  { key: 'address', label: 'Urban address', type: 'binary', positiveCategory: 'U' },
];

const GRADE_FEATURES: FeatureSpec[] = [
  { key: 'G2', label: 'Second period grade (G2)', type: 'number' },
  { key: 'G1', label: 'First period grade (G1)', type: 'number' },
];

interface TreeNode {
  leaf: boolean;
  value: number; // Regression mean OR classification pass probability
  featureIdx?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

interface TrainPreprocessor {
  specs: FeatureSpec[];
  defaults: Record<string, number | string>;
  medians: number[];
}

export interface ModelMetrics {
  mode: PredictionMode;
  trainSize: number;
  testSize: number;
  mae: number;
  rmse: number;
  r2: number;
  accuracy: number;
  failRecall: number;
  baselineName: string;
  baselineMae: number;
  baselineAccuracy: number;
  beatsBaseline: boolean;
  cvMae: number;
  cvRmse: number;
  cvR2: number;
  cvAccuracy: number;
}

export interface FeatureImportanceRow {
  feature: string;
  label: string;
  importance: number;
}

export interface TrainedModelBundle {
  mode: PredictionMode;
  specs: FeatureSpec[];
  preprocessor: TrainPreprocessor;
  regTrees: TreeNode[];
  clsTrees: TreeNode[];
  metrics: ModelMetrics;
  importances: FeatureImportanceRow[];
  cohortAvgPred: number;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function modeString(vals: string[]): string {
  const counts = new Map<string, number>();
  for (const v of vals) counts.set(v, (counts.get(v) || 0) + 1);
  let best = vals[0] || 'no';
  let bestCount = -1;
  for (const [k, c] of counts.entries()) {
    if (c > bestCount) {
      best = k;
      bestCount = c;
    }
  }
  return best;
}

/**
 * Strictly fits imputation defaults & medians on TRAINING rows only (no data leakage).
 */
function fitPreprocessor(trainRows: UciStudentRecord[], specs: FeatureSpec[]): TrainPreprocessor {
  const defaults: Record<string, number | string> = {};
  const medians: number[] = [];

  for (const spec of specs) {
    if (spec.type === 'number') {
      const vals = trainRows
        .map((r) => Number(r[spec.key]))
        .filter((v) => Number.isFinite(v));
      const med = median(vals);
      defaults[String(spec.key)] = Math.round(med);
      medians.push(med);
    } else {
      const vals = trainRows.map((r) => String(r[spec.key] ?? 'no'));
      const m = modeString(vals);
      defaults[String(spec.key)] = m;
      medians.push(m === spec.positiveCategory ? 1 : 0);
    }
  }

  return { specs, defaults, medians };
}

function encodeRow(row: Partial<Record<string, number | string>>, prep: TrainPreprocessor): number[] {
  return prep.specs.map((spec, idx) => {
    const raw = row[String(spec.key)];
    if (spec.type === 'number') {
      const num = Number(raw);
      return Number.isFinite(num) ? num : prep.medians[idx];
    }
    const str = raw !== undefined ? String(raw) : String(prep.defaults[String(spec.key)]);
    return str === spec.positiveCategory ? 1 : 0;
  });
}

export function stratifiedSplit(rows: UciStudentRecord[], testRatio = 0.2, seed = 42): {
  train: UciStudentRecord[];
  test: UciStudentRecord[];
} {
  const rng = createRng(seed);
  const passRows = rows.filter((r) => r.G3 >= PASS_MARK);
  const failRows = rows.filter((r) => r.G3 < PASS_MARK);

  const shuffle = <T,>(arr: T[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const pShuf = shuffle(passRows);
  const fShuf = shuffle(failRows);
  const pTestN = Math.max(1, Math.round(pShuf.length * testRatio));
  const fTestN = Math.max(1, Math.round(fShuf.length * testRatio));

  return {
    test: [...pShuf.slice(0, pTestN), ...fShuf.slice(0, fTestN)],
    train: [...pShuf.slice(pTestN), ...fShuf.slice(fTestN)],
  };
}

function buildCartTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minLeaf: number,
  maxFeatures: number,
  isClassification: boolean,
  rng: () => number,
  importancesAcc: number[]
): TreeNode {
  const n = indices.length;
  const meanVal = indices.reduce((s, i) => s + y[i], 0) / Math.max(1, n);

  if (depth >= maxDepth || n < minLeaf * 2) {
    return { leaf: true, value: meanVal };
  }

  // Check purity
  let allSame = true;
  const firstY = y[indices[0]];
  for (let k = 1; k < n; k++) {
    if (y[indices[k]] !== firstY) {
      allSame = false;
      break;
    }
  }
  if (allSame) {
    return { leaf: true, value: meanVal };
  }

  const numFeatures = X[0].length;
  const featIndices = Array.from({ length: numFeatures }, (_, i) => i);
  for (let i = featIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [featIndices[i], featIndices[j]] = [featIndices[j], featIndices[i]];
  }
  const candidateFeatures = featIndices.slice(0, maxFeatures);

  const parentImpurity = isClassification
    ? 2 * meanVal * (1 - meanVal)
    : indices.reduce((s, i) => s + (y[i] - meanVal) ** 2, 0) / n;

  let bestGain = 1e-7;
  let bestFeature = -1;
  let bestThreshold = 0;

  for (const fIdx of candidateFeatures) {
    const pairs = indices.map((idx) => ({ x: X[idx][fIdx], y: y[idx] }));
    pairs.sort((a, b) => a.x - b.x);

    let leftSum = 0;
    let leftSqSum = 0;
    const totalSum = pairs.reduce((s, p) => s + p.y, 0);
    const totalSqSum = pairs.reduce((s, p) => s + p.y * p.y, 0);

    for (let i = 0; i < n - 1; i++) {
      leftSum += pairs[i].y;
      leftSqSum += pairs[i].y * pairs[i].y;

      const leftN = i + 1;
      const rightN = n - leftN;

      if (pairs[i].x === pairs[i + 1].x) continue;
      if (leftN < minLeaf || rightN < minLeaf) continue;

      const rightSum = totalSum - leftSum;
      const rightSqSum = totalSqSum - leftSqSum;

      const leftMean = leftSum / leftN;
      const rightMean = rightSum / rightN;

      const leftImp = isClassification
        ? 2 * leftMean * (1 - leftMean)
        : Math.max(0, leftSqSum / leftN - leftMean * leftMean);
      const rightImp = isClassification
        ? 2 * rightMean * (1 - rightMean)
        : Math.max(0, rightSqSum / rightN - rightMean * rightMean);

      const weightedImp = (leftN / n) * leftImp + (rightN / n) * rightImp;
      const gain = parentImpurity - weightedImp;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThreshold = (pairs[i].x + pairs[i + 1].x) / 2;
      }
    }
  }

  if (bestFeature === -1) {
    return { leaf: true, value: meanVal };
  }

  importancesAcc[bestFeature] += bestGain * n;

  const leftIndices: number[] = [];
  const rightIndices: number[] = [];
  for (const idx of indices) {
    if (X[idx][bestFeature] <= bestThreshold) {
      leftIndices.push(idx);
    } else {
      rightIndices.push(idx);
    }
  }

  return {
    leaf: false,
    value: meanVal,
    featureIdx: bestFeature,
    threshold: bestThreshold,
    left: buildCartTree(X, y, leftIndices, depth + 1, maxDepth, minLeaf, maxFeatures, isClassification, rng, importancesAcc),
    right: buildCartTree(X, y, rightIndices, depth + 1, maxDepth, minLeaf, maxFeatures, isClassification, rng, importancesAcc),
  };
}

function predictTree(node: TreeNode, x: number[]): number {
  let cur: TreeNode = node;
  while (!cur.leaf && cur.featureIdx !== undefined && cur.threshold !== undefined) {
    if (x[cur.featureIdx] <= cur.threshold) {
      cur = cur.left!;
    } else {
      cur = cur.right!;
    }
  }
  return cur.value;
}

function fitRandomForest(
  X: number[][],
  y: number[],
  nTrees: number,
  maxDepth: number,
  minLeaf: number,
  isClassification: boolean,
  seed: number
): { trees: TreeNode[]; importances: number[] } {
  const rng = createRng(seed);
  const n = X.length;
  const p = X[0].length;
  const maxFeatures = isClassification
    ? Math.max(2, Math.round(Math.sqrt(p)))
    : Math.max(2, Math.round(p * 0.65));
  const importancesAcc = new Array(p).fill(0);
  const trees: TreeNode[] = [];

  for (let t = 0; t < nTrees; t++) {
    const bootIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      bootIndices.push(Math.floor(rng() * n));
    }
    trees.push(
      buildCartTree(X, y, bootIndices, 0, maxDepth, minLeaf, maxFeatures, isClassification, rng, importancesAcc)
    );
  }

  const totalImp = importancesAcc.reduce((a, b) => a + b, 0);
  const normalized = totalImp > 0 ? importancesAcc.map((v) => v / totalImp) : importancesAcc.map(() => 1 / p);
  return { trees, importances: normalized };
}

function evaluateRegression(yTrue: number[], yPred: number[]): { mae: number; rmse: number; r2: number } {
  const n = yTrue.length || 1;
  const meanY = yTrue.reduce((a, b) => a + b, 0) / n;
  let absErr = 0;
  let sqErr = 0;
  let ssTot = 0;

  for (let i = 0; i < n; i++) {
    const err = yTrue[i] - yPred[i];
    absErr += Math.abs(err);
    sqErr += err * err;
    ssTot += (yTrue[i] - meanY) ** 2;
  }

  const mae = absErr / n;
  const rmse = Math.sqrt(sqErr / n);
  const r2 = ssTot > 0 ? 1 - sqErr / ssTot : 0;

  return { mae, rmse, r2 };
}

function evaluateClassification(yTruePass: number[], yPredProb: number[]): {
  accuracy: number;
  failRecall: number;
} {
  let correct = 0;
  let actualFail = 0;
  let caughtFail = 0;

  for (let i = 0; i < yTruePass.length; i++) {
    const predPass = yPredProb[i] >= 0.5 ? 1 : 0;
    if (predPass === yTruePass[i]) correct++;
    if (yTruePass[i] === 0) {
      actualFail++;
      if (predPass === 0) caughtFail++;
    }
  }

  return {
    accuracy: correct / Math.max(1, yTruePass.length),
    failRecall: actualFail > 0 ? caughtFail / actualFail : 1,
  };
}

function runFiveFoldCv(
  rows: UciStudentRecord[],
  specs: FeatureSpec[],
  seed = 101
): { cvMae: number; cvRmse: number; cvR2: number; cvAccuracy: number } {
  const rng = createRng(seed);
  const passRows = rows.filter((r) => r.G3 >= PASS_MARK);
  const failRows = rows.filter((r) => r.G3 < PASS_MARK);

  const shuffle = <T,>(arr: T[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const pShuf = shuffle(passRows);
  const fShuf = shuffle(failRows);
  const folds: UciStudentRecord[][] = [[], [], [], [], []];

  pShuf.forEach((r, idx) => folds[idx % 5].push(r));
  fShuf.forEach((r, idx) => folds[idx % 5].push(r));

  let maeSum = 0;
  let rmseSum = 0;
  let r2Sum = 0;
  let accSum = 0;

  for (let k = 0; k < 5; k++) {
    const valRows = folds[k];
    const trainRows = folds.flatMap((f, idx) => (idx === k ? [] : f));

    // Fit preprocessing strictly on fold's training split
    const prep = fitPreprocessor(trainRows, specs);
    const XTrain = trainRows.map((r) => encodeRow(r as unknown as Record<string, number | string>, prep));
    const yTrainReg = trainRows.map((r) => r.G3);
    const yTrainCls = trainRows.map((r) => (r.G3 >= PASS_MARK ? 1 : 0));

    const XVal = valRows.map((r) => encodeRow(r as unknown as Record<string, number | string>, prep));
    const yValReg = valRows.map((r) => r.G3);
    const yValCls = valRows.map((r) => (r.G3 >= PASS_MARK ? 1 : 0));

    const regForest = fitRandomForest(XTrain, yTrainReg, 18, 6, 4, false, seed + k);
    const clsForest = fitRandomForest(XTrain, yTrainCls, 18, 6, 4, true, seed + 50 + k);

    const valPredReg = XVal.map((x) => {
      const preds = regForest.trees.map((t) => predictTree(t, x));
      return preds.reduce((a, b) => a + b, 0) / preds.length;
    });
    const valPredCls = XVal.map((x) => {
      const preds = clsForest.trees.map((t) => predictTree(t, x));
      return preds.reduce((a, b) => a + b, 0) / preds.length;
    });

    const regEval = evaluateRegression(yValReg, valPredReg);
    const clsEval = evaluateClassification(yValCls, valPredCls);

    maeSum += regEval.mae;
    rmseSum += regEval.rmse;
    r2Sum += regEval.r2;
    accSum += clsEval.accuracy;
  }

  return {
    cvMae: Number((maeSum / 5).toFixed(2)),
    cvRmse: Number((rmseSum / 5).toFixed(2)),
    cvR2: Number((r2Sum / 5).toFixed(3)),
    cvAccuracy: Number((accSum / 5).toFixed(3)),
  };
}

export function trainUciModels(df: UciStudentRecord[], mode: PredictionMode): TrainedModelBundle {
  const specs = mode === 'with_grades' ? [...GRADE_FEATURES, ...BASE_FEATURES] : [...BASE_FEATURES];
  const { train, test } = stratifiedSplit(df, 0.2, 42);

  const preprocessor = fitPreprocessor(train, specs);
  const XTrain = train.map((r) => encodeRow(r as unknown as Record<string, number | string>, preprocessor));
  const yTrainReg = train.map((r) => r.G3);
  const yTrainCls = train.map((r) => (r.G3 >= PASS_MARK ? 1 : 0));

  const XTest = test.map((r) => encodeRow(r as unknown as Record<string, number | string>, preprocessor));
  const yTestReg = test.map((r) => r.G3);
  const yTestCls = test.map((r) => (r.G3 >= PASS_MARK ? 1 : 0));

  const regForest = fitRandomForest(XTrain, yTrainReg, 28, 6, 4, false, 77);
  const clsForest = fitRandomForest(XTrain, yTrainCls, 28, 6, 4, true, 177);

  const testPredReg = XTest.map((x) => {
    const vals = regForest.trees.map((t) => predictTree(t, x));
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  });
  const testPredCls = XTest.map((x) => {
    const vals = clsForest.trees.map((t) => predictTree(t, x));
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  });

  const regEval = evaluateRegression(yTestReg, testPredReg);
  const clsEval = evaluateClassification(yTestCls, testPredCls);

  // Simple baseline computed strictly from train split (or G2 in with_grades mode)
  const trainMeanG3 = yTrainReg.reduce((a, b) => a + b, 0) / Math.max(1, yTrainReg.length);
  const majorityPass = yTrainCls.filter((v) => v === 1).length >= yTrainCls.length / 2 ? 1 : 0;

  const baselinePredReg =
    mode === 'with_grades' ? test.map((r) => r.G2) : test.map(() => trainMeanG3);
  const baselinePredCls =
    mode === 'with_grades' ? test.map((r) => (r.G2 >= PASS_MARK ? 1 : 0)) : test.map(() => majorityPass);

  const baselineRegEval = evaluateRegression(yTestReg, baselinePredReg);
  const baselineClsEval = evaluateClassification(yTestCls, baselinePredCls);
  const baselineName =
    mode === 'with_grades' ? 'Repeat last period grade (G2)' : 'Predict training mean grade';

  const cv = runFiveFoldCv(df, specs, 202);

  const importances: FeatureImportanceRow[] = specs
    .map((spec, idx) => ({
      feature: String(spec.key),
      label: spec.label,
      importance: Number((regForest.importances[idx] * 100).toFixed(1)),
    }))
    .sort((a, b) => b.importance - a.importance);

  return {
    mode,
    specs,
    preprocessor,
    regTrees: regForest.trees,
    clsTrees: clsForest.trees,
    metrics: {
      mode,
      trainSize: train.length,
      testSize: test.length,
      mae: Number(regEval.mae.toFixed(2)),
      rmse: Number(regEval.rmse.toFixed(2)),
      r2: Number(regEval.r2.toFixed(3)),
      accuracy: Number(clsEval.accuracy.toFixed(3)),
      failRecall: Number(clsEval.failRecall.toFixed(3)),
      baselineName,
      baselineMae: Number(baselineRegEval.mae.toFixed(2)),
      baselineAccuracy: Number(baselineClsEval.accuracy.toFixed(3)),
      beatsBaseline: regEval.mae <= baselineRegEval.mae,
      ...cv,
    },
    importances,
    cohortAvgPred: Number(trainMeanG3.toFixed(2)),
  };
}

export interface StudentPredictionResult {
  grade: number;
  lowGrade: number;
  highGrade: number;
  passProb: number;
  willPass: boolean;
}

export function predictUciStudent(
  bundle: TrainedModelBundle,
  inputs: Partial<Record<string, number | string>>
): StudentPredictionResult {
  const x = encodeRow(inputs, bundle.preprocessor);
  const regVals = bundle.regTrees.map((t) => predictTree(t, x));
  const clsVals = bundle.clsTrees.map((t) => predictTree(t, x));

  const meanGrade = regVals.reduce((a, b) => a + b, 0) / regVals.length;
  const variance =
    regVals.reduce((s, v) => s + (v - meanGrade) ** 2, 0) / Math.max(1, regVals.length);
  const std = Math.sqrt(variance);

  const passProb = clsVals.reduce((a, b) => a + b, 0) / clsVals.length;
  const boundedGrade = Math.max(0, Math.min(20, meanGrade));

  return {
    grade: Number(boundedGrade.toFixed(1)),
    lowGrade: Number(Math.max(0, boundedGrade - std).toFixed(1)),
    highGrade: Number(Math.min(20, boundedGrade + std).toFixed(1)),
    passProb: Number(Math.max(0.01, Math.min(0.99, passProb)).toFixed(2)),
    willPass: passProb >= 0.5,
  };
}

export interface LocalDriverRow {
  feature: string;
  label: string;
  studentValue: string;
  impactPts: number;
}

/**
 * Local sensitivity explanation: measures how replacing each feature with its
 * training-set default changes the predicted grade.
 */
export function explainUciPrediction(
  bundle: TrainedModelBundle,
  inputs: Partial<Record<string, number | string>>
): LocalDriverRow[] {
  const fullPred = predictUciStudent(bundle, inputs).grade;
  const drivers: LocalDriverRow[] = [];

  for (const spec of bundle.specs.slice(0, 10)) {
    const key = String(spec.key);
    const studentVal = inputs[key] ?? bundle.preprocessor.defaults[key];
    const baselineInputs = { ...inputs, [key]: bundle.preprocessor.defaults[key] };
    const withoutVal = predictUciStudent(bundle, baselineInputs).grade;
    const impactPts = Number((fullPred - withoutVal).toFixed(2));
    if (Math.abs(impactPts) >= 0.05) {
      drivers.push({
        feature: key,
        label: spec.label,
        studentValue: String(studentVal),
        impactPts,
      });
    }
  }

  return drivers.sort((a, b) => Math.abs(b.impactPts) - Math.abs(a.impactPts)).slice(0, 6);
}
