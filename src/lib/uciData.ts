export const PASS_MARK = 10;

export type GradeBand = '0-4' | '5-9' | '10-13' | '14-16' | '17-20';

export interface UciStudentRecord {
  student_id: number;
  school: string;
  sex: string;
  age: number;
  address: string;
  famsize: string;
  Pstatus: string;
  Medu: number;
  Fedu: number;
  studytime: number;
  failures: number;
  schoolsup: string;
  famsup: string;
  paid: string;
  activities: string;
  nursery: string;
  higher: string;
  internet: string;
  romantic: string;
  famrel: number;
  freetime: number;
  goout: number;
  Dalc: number;
  Walc: number;
  health: number;
  absences: number;
  G1: number;
  G2: number;
  G3: number;
  result: 'Pass' | 'Fail';
  grade_band: GradeBand;
}

export function getGradeBand(g3: number): GradeBand {
  if (g3 <= 4) return '0-4';
  if (g3 <= 9) return '5-9';
  if (g3 <= 13) return '10-13';
  if (g3 <= 16) return '14-16';
  return '17-20';
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalApprox(rng: () => number): number {
  let sum = 0;
  for (let i = 0; i < 6; i++) sum += rng();
  return (sum - 3) / 0.707;
}

/**
 * Generates a clearly labelled synthetic cohort matching the UCI student-mat.csv schema.
 * Used strictly for demonstration when the real UCI CSV is not uploaded.
 */
export function generateDemoUciData(n = 395, seed = 42): UciStudentRecord[] {
  const rng = createMulberry32(seed);
  const rows: UciStudentRecord[] = [];

  for (let i = 0; i < n; i++) {
    const school = rng() < 0.88 ? 'GP' : 'MS';
    const sex = rng() < 0.52 ? 'F' : 'M';
    const age = clampInt(16.6 + normalApprox(rng) * 1.1, 15, 22);
    const address = rng() < 0.78 ? 'U' : 'R';
    const famsize = rng() < 0.71 ? 'GT3' : 'LE3';
    const Pstatus = rng() < 0.9 ? 'T' : 'A';
    const Medu = clampInt(2.7 + normalApprox(rng) * 1.1, 0, 4);
    const Fedu = clampInt(2.5 + normalApprox(rng) * 1.1, 0, 4);

    const studyRoll = rng();
    const studytime = studyRoll < 0.26 ? 1 : studyRoll < 0.76 ? 2 : studyRoll < 0.92 ? 3 : 4;

    const failRoll = rng();
    const failures = failRoll < 0.78 ? 0 : failRoll < 0.91 ? 1 : failRoll < 0.96 ? 2 : 3;

    const schoolsup = rng() < 0.13 ? 'yes' : 'no';
    const famsup = rng() < 0.61 ? 'yes' : 'no';
    const paid = rng() < 0.46 ? 'yes' : 'no';
    const activities = rng() < 0.51 ? 'yes' : 'no';
    const nursery = rng() < 0.8 ? 'yes' : 'no';
    const higher = rng() < 0.94 ? 'yes' : 'no';
    const internet = rng() < 0.83 ? 'yes' : 'no';
    const romantic = rng() < 0.33 ? 'yes' : 'no';

    const famrel = clampInt(3.9 + normalApprox(rng) * 0.9, 1, 5);
    const freetime = clampInt(3.2 + normalApprox(rng) * 1.0, 1, 5);
    const goout = clampInt(3.1 + normalApprox(rng) * 1.1, 1, 5);
    const Dalc = clampInt(1.4 + Math.abs(normalApprox(rng)) * 0.7, 1, 5);
    const Walc = clampInt(2.2 + normalApprox(rng) * 1.2, 1, 5);
    const health = clampInt(3.5 + normalApprox(rng) * 1.3, 1, 5);

    const absRaw = Math.exp(rng() * 2.5) - 1 + failures * 2.2;
    const absences = clampInt(absRaw, 0, 40);

    const latent =
      10.6 +
      (studytime - 2) * 1.05 -
      failures * 2.35 +
      (higher === 'yes' ? 1.4 : -1.5) +
      (Medu - 2) * 0.45 +
      (famsup === 'yes' ? 0.35 : 0) -
      (goout - 3) * 0.48 -
      (Walc - 2) * 0.28 -
      Math.min(absences, 25) * 0.11 +
      normalApprox(rng) * 2.2;

    const G1 = clampInt(latent + normalApprox(rng) * 1.1, 3, 19);
    const G2 = clampInt(G1 * 0.78 + latent * 0.24 + normalApprox(rng) * 1.2, 0, 20);

    // Real UCI student-mat.csv includes ~9% zero final grades (typically skipped exams)
    const skippedExam = (G2 <= 5 && rng() < 0.42) || rng() < 0.045;
    const G3 = skippedExam ? 0 : clampInt(G2 * 0.75 + G1 * 0.22 + (studytime - 2) * 0.35 - absences * 0.03 + normalApprox(rng) * 1.0, 1, 20);

    rows.push({
      student_id: i + 1,
      school,
      sex,
      age,
      address,
      famsize,
      Pstatus,
      Medu,
      Fedu,
      studytime,
      failures,
      schoolsup,
      famsup,
      paid,
      activities,
      nursery,
      higher,
      internet,
      romantic,
      famrel,
      freetime,
      goout,
      Dalc,
      Walc,
      health,
      absences,
      G1,
      G2,
      G3,
      result: G3 >= PASS_MARK ? 'Pass' : 'Fail',
      grade_band: getGradeBand(G3),
    });
  }

  return rows;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out.map((s) => s.replace(/^"|"$/g, '').trim());
}

function parseIntField(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === '') return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return clampInt(num, min, max);
}

function parseYesNo(raw: string | undefined, fallback = 'no'): string {
  const v = (raw || '').toLowerCase();
  if (v === 'yes' || v === '1' || v === 'true') return 'yes';
  if (v === 'no' || v === '0' || v === 'false') return 'no';
  return fallback;
}

export function parseUciCsv(csvText: string): UciStudentRecord[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 10) {
    throw new Error('CSV file must have a header row and at least 10 student rows for analysis and train/test splitting.');
  }

  const headerLine = lines[0];
  const semiCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  const delimiter = semiCount >= commaCount ? ';' : ',';

  const headers = splitCsvLine(headerLine, delimiter);
  const idx = (name: string) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());

  const g1Idx = idx('G1');
  const g2Idx = idx('G2');
  const g3Idx = idx('G3');

  if (g1Idx === -1 || g2Idx === -1 || g3Idx === -1) {
    throw new Error(
      'Required columns G1, G2, and G3 were not found. Please upload a UCI Student Performance CSV (semicolon or comma separated).'
    );
  }

  const rows: UciStudentRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length < 3) continue;

    const g1 = Number(cols[g1Idx]);
    const g2 = Number(cols[g2Idx]);
    const g3 = Number(cols[g3Idx]);

    if (!Number.isFinite(g1) || !Number.isFinite(g2) || !Number.isFinite(g3)) {
      continue;
    }

    const get = (name: string) => {
      const k = idx(name);
      return k >= 0 ? cols[k] : undefined;
    };

    const clampedG1 = clampInt(g1, 0, 20);
    const clampedG2 = clampInt(g2, 0, 20);
    const clampedG3 = clampInt(g3, 0, 20);

    rows.push({
      student_id: rows.length + 1,
      school: get('school') || 'GP',
      sex: get('sex') || 'F',
      age: parseIntField(get('age'), 17, 14, 24),
      address: get('address') || 'U',
      famsize: get('famsize') || 'GT3',
      Pstatus: get('Pstatus') || 'T',
      Medu: parseIntField(get('Medu'), 2, 0, 4),
      Fedu: parseIntField(get('Fedu'), 2, 0, 4),
      studytime: parseIntField(get('studytime'), 2, 1, 4),
      failures: parseIntField(get('failures'), 0, 0, 4),
      schoolsup: parseYesNo(get('schoolsup'), 'no'),
      famsup: parseYesNo(get('famsup'), 'yes'),
      paid: parseYesNo(get('paid'), 'no'),
      activities: parseYesNo(get('activities'), 'no'),
      nursery: parseYesNo(get('nursery'), 'yes'),
      higher: parseYesNo(get('higher'), 'yes'),
      internet: parseYesNo(get('internet'), 'yes'),
      romantic: parseYesNo(get('romantic'), 'no'),
      famrel: parseIntField(get('famrel'), 4, 1, 5),
      freetime: parseIntField(get('freetime'), 3, 1, 5),
      goout: parseIntField(get('goout'), 3, 1, 5),
      Dalc: parseIntField(get('Dalc'), 1, 1, 5),
      Walc: parseIntField(get('Walc'), 2, 1, 5),
      health: parseIntField(get('health'), 3, 1, 5),
      absences: parseIntField(get('absences'), 4, 0, 93),
      G1: clampedG1,
      G2: clampedG2,
      G3: clampedG3,
      result: clampedG3 >= PASS_MARK ? 'Pass' : 'Fail',
      grade_band: getGradeBand(clampedG3),
    });
  }

  if (rows.length < 15) {
    throw new Error('Fewer than 15 valid student rows found after parsing. Please verify G1, G2, and G3 contain numbers between 0 and 20.');
  }

  return rows;
}
