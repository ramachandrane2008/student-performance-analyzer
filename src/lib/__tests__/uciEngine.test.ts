import { describe, it, expect } from 'vitest';
import { generateDemoUciData, parseUciCsv, PASS_MARK } from '../uciData';
import { stratifiedSplit, trainUciModels } from '../uciModel';
import {
  overviewStats,
  groupSummary,
  correlationsWithoutGrades,
  riskScores,
  riskValidation,
} from '../uciAnalysis';

describe('UCI Model & Analysis Engine Tests', () => {
  const demoData = generateDemoUciData(200, 42);

  it('generates valid demo student records', () => {
    expect(demoData.length).toBe(200);
    expect(demoData[0].student_id).toBe(1);
    expect(typeof demoData[0].G3).toBe('number');
    expect(['Pass', 'Fail']).toContain(demoData[0].result);
  });

  it('ensures zero student overlap between train and test splits and preserves pass/fail ratio', () => {
    const { train, test } = stratifiedSplit(demoData, 0.2, 42);

    expect(train.length + test.length).toBe(demoData.length);
    const trainIds = new Set(train.map((r) => r.student_id));
    const testIds = new Set(test.map((r) => r.student_id));

    for (const id of testIds) {
      expect(trainIds.has(id)).toBe(false);
    }

    const totalPassRatio = demoData.filter((r) => r.G3 >= PASS_MARK).length / demoData.length;
    const trainPassRatio = train.filter((r) => r.G3 >= PASS_MARK).length / train.length;
    const testPassRatio = test.filter((r) => r.G3 >= PASS_MARK).length / test.length;

    expect(Math.abs(trainPassRatio - totalPassRatio)).toBeLessThan(0.03);
    expect(Math.abs(testPassRatio - totalPassRatio)).toBeLessThan(0.03);
  });

  it('trains models in "with_grades" and "early" modes with valid metric ranges and excludes G1/G2 in early mode', () => {
    const bundleWithGrades = trainUciModels(demoData, 'with_grades');
    expect(bundleWithGrades.metrics.accuracy).toBeGreaterThanOrEqual(0);
    expect(bundleWithGrades.metrics.accuracy).toBeLessThanOrEqual(1);
    expect(bundleWithGrades.metrics.mae).toBeGreaterThanOrEqual(0);
    expect(bundleWithGrades.metrics.cvAccuracy).toBeGreaterThanOrEqual(0);
    expect(bundleWithGrades.metrics.cvAccuracy).toBeLessThanOrEqual(1);
    expect(bundleWithGrades.metrics.cvMae).toBeGreaterThanOrEqual(0);
    expect(bundleWithGrades.metrics.trainSize + bundleWithGrades.metrics.testSize).toBe(demoData.length);

    const bundleEarly = trainUciModels(demoData, 'early');
    expect(bundleEarly.metrics.accuracy).toBeGreaterThanOrEqual(0);
    expect(bundleEarly.metrics.accuracy).toBeLessThanOrEqual(1);
    expect(bundleEarly.metrics.mae).toBeGreaterThanOrEqual(0);
    expect(bundleEarly.metrics.cvAccuracy).toBeGreaterThanOrEqual(0);
    expect(bundleEarly.metrics.cvAccuracy).toBeLessThanOrEqual(1);
    expect(bundleEarly.metrics.cvMae).toBeGreaterThanOrEqual(0);

    // Early mode specs must NOT include G1 or G2
    const hasG1OrG2 = bundleEarly.specs.some((s) => s.key === 'G1' || s.key === 'G2');
    expect(hasG1OrG2).toBe(false);
  });

  it('computes overview stats, group summary, grade-free correlations, and risk scoring from uciAnalysis', () => {
    const stats = overviewStats(demoData);
    expect(stats.students).toBe(200);
    expect(stats.passRate).toBeGreaterThanOrEqual(0);
    expect(stats.passRate).toBeLessThanOrEqual(100);

    const summary = groupSummary(demoData, 'studytime');
    expect(summary.length).toBeGreaterThan(0);
    expect(summary[0].students).toBeGreaterThan(0);

    const corrs = correlationsWithoutGrades(demoData);
    expect(corrs.some((c) => c.factor === 'G1' || c.factor === 'G2')).toBe(false);
    for (const c of corrs) {
      expect(c.correlation).toBeGreaterThanOrEqual(-1);
      expect(c.correlation).toBeLessThanOrEqual(1);
    }

    const scored = riskScores(demoData);
    expect(scored.length).toBe(demoData.length);
    const validation = riskValidation(scored);
    expect(validation.map((v) => v.risk_level)).toEqual(['High', 'Medium', 'Low']);
  });

  it('parses UCI CSV successfully with both semicolon and comma delimiters, and throws on missing G1/G2/G3', () => {
    const header = 'school;sex;age;address;famsize;Pstatus;Medu;Fedu;studytime;failures;schoolsup;famsup;paid;activities;nursery;higher;internet;romantic;famrel;freetime;goout;Dalc;Walc;health;absences;G1;G2;G3';
    const sampleRow = 'GP;F;18;U;GT3;T;4;4;2;0;yes;no;no;no;yes;yes;no;no;4;3;4;1;1;3;4;12;13;14';

    // Semicolon delimiter
    const csvSemicolon = [header, ...Array(18).fill(sampleRow)].join('\n');
    const parsedSemi = parseUciCsv(csvSemicolon);
    expect(parsedSemi.length).toBe(18);
    expect(parsedSemi[0].G1).toBe(12);
    expect(parsedSemi[0].G2).toBe(13);
    expect(parsedSemi[0].G3).toBe(14);

    // Comma delimiter
    const csvComma = [header.replace(/;/g, ','), ...Array(18).fill(sampleRow.replace(/;/g, ','))].join('\n');
    const parsedComma = parseUciCsv(csvComma);
    expect(parsedComma.length).toBe(18);

    // Missing G1, G2, or G3 should throw error
    for (const col of ['G1', 'G2', 'G3']) {
      const badCsv = [header.replace(col, 'ExtraCol'), ...Array(18).fill(sampleRow)].join('\n');
      expect(() => parseUciCsv(badCsv)).toThrowError();
    }
  });
});
