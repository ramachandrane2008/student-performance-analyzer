import { PASS_MARK, UciStudentRecord } from './uciData';

export interface OverviewStats {
  students: number;
  avgFinal: number;
  passRate: number;
  topScore: number;
  avgAbsences: number;
  zeroGradeCount: number;
  g1Mean: number;
  g2Mean: number;
  g3Mean: number;
}

export function overviewStats(df: UciStudentRecord[]): OverviewStats {
  const n = df.length || 1;
  const g1Mean = df.reduce((s, r) => s + r.G1, 0) / n;
  const g2Mean = df.reduce((s, r) => s + r.G2, 0) / n;
  const g3Mean = df.reduce((s, r) => s + r.G3, 0) / n;
  const passed = df.filter((r) => r.G3 >= PASS_MARK).length;
  const topScore = df.reduce((m, r) => Math.max(m, r.G3), 0);
  const avgAbsences = df.reduce((s, r) => s + r.absences, 0) / n;
  const zeroGradeCount = df.filter((r) => r.G3 === 0).length;

  return {
    students: df.length,
    avgFinal: Number(g3Mean.toFixed(2)),
    passRate: Number(((passed / n) * 100).toFixed(1)),
    topScore,
    avgAbsences: Number(avgAbsences.toFixed(1)),
    zeroGradeCount,
    g1Mean: Number(g1Mean.toFixed(2)),
    g2Mean: Number(g2Mean.toFixed(2)),
    g3Mean: Number(g3Mean.toFixed(2)),
  };
}

export interface FactorOption {
  key: string;
  label: string;
}

export const EXPLORE_FACTORS: FactorOption[] = [
  { key: 'studytime', label: 'Weekly Study Time (1: <2h, 2: 2-5h, 3: 5-10h, 4: >10h)' },
  { key: 'failures', label: 'Past Class Failures (0 to 3+)' },
  { key: 'absences_group', label: 'Absences Bucket (0, 1-5, 6-14, 15+)' },
  { key: 'famsup', label: 'Family Educational Support (yes / no)' },
  { key: 'schoolsup', label: 'Extra School Support (yes / no)' },
  { key: 'higher', label: 'Wants Higher Education (yes / no)' },
  { key: 'internet', label: 'Internet Access at Home (yes / no)' },
  { key: 'goout', label: 'Going Out with Friends (1 low - 5 high)' },
  { key: 'freetime', label: 'Free Time After School (1 low - 5 high)' },
  { key: 'Walc', label: 'Weekend Alcohol (1 low - 5 high)' },
  { key: 'Dalc', label: 'Workday Alcohol (1 low - 5 high)' },
  { key: 'Medu', label: 'Mother Education Level (0 to 4)' },
  { key: 'health', label: 'Health Status (1 bad - 5 good)' },
  { key: 'address', label: 'Home Area (U: Urban / R: Rural)' },
  { key: 'sex', label: 'Gender (F / M)' },
];

function absenceBucket(absences: number): string {
  if (absences === 0) return '0 days';
  if (absences <= 5) return '1-5 days';
  if (absences <= 14) return '6-14 days';
  return '15+ days';
}

function studytimeLabel(val: number): string {
  if (val === 1) return '1 (<2h/wk)';
  if (val === 2) return '2 (2-5h/wk)';
  if (val === 3) return '3 (5-10h/wk)';
  return '4 (>10h/wk)';
}

export interface GroupSummaryRow {
  group: string;
  students: number;
  avg_final: number;
  pass_rate: number;
}

export function groupSummary(df: UciStudentRecord[], factorKey: string): GroupSummaryRow[] {
  const buckets = new Map<string, UciStudentRecord[]>();

  for (const row of df) {
    let key: string;
    if (factorKey === 'absences_group') {
      key = absenceBucket(row.absences);
    } else if (factorKey === 'studytime') {
      key = studytimeLabel(row.studytime);
    } else {
      key = String((row as unknown as Record<string, unknown>)[factorKey] ?? 'Unknown');
    }
    const list = buckets.get(key) || [];
    list.push(row);
    buckets.set(key, list);
  }

  const orderMap: Record<string, number> = {
    '0 days': 0,
    '1-5 days': 1,
    '6-14 days': 2,
    '15+ days': 3,
  };

  return Array.from(buckets.entries())
    .map(([group, rows]) => {
      const n = rows.length;
      const avg = rows.reduce((s, r) => s + r.G3, 0) / n;
      const pass = (rows.filter((r) => r.G3 >= PASS_MARK).length / n) * 100;
      return {
        group,
        students: n,
        avg_final: Number(avg.toFixed(2)),
        pass_rate: Number(pass.toFixed(1)),
      };
    })
    .sort((a, b) => {
      if (a.group in orderMap && b.group in orderMap) {
        return orderMap[a.group] - orderMap[b.group];
      }
      return a.group.localeCompare(b.group, undefined, { numeric: true });
    });
}

export interface CorrelationRow {
  factor: string;
  label: string;
  correlation: number;
}

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den > 0 ? num / den : 0;
}

export function correlationsWithoutGrades(df: UciStudentRecord[]): CorrelationRow[] {
  const numericCols: Array<{ key: keyof UciStudentRecord; label: string }> = [
    { key: 'failures', label: 'Past failures' },
    { key: 'Medu', label: 'Mother education' },
    { key: 'Fedu', label: 'Father education' },
    { key: 'studytime', label: 'Weekly study time' },
    { key: 'age', label: 'Student age' },
    { key: 'goout', label: 'Going out frequency' },
    { key: 'absences', label: 'Absences' },
    { key: 'Walc', label: 'Weekend alcohol' },
    { key: 'Dalc', label: 'Workday alcohol' },
    { key: 'health', label: 'Health rating' },
    { key: 'freetime', label: 'Free time' },
    { key: 'famrel', label: 'Family relationship' },
  ];

  const ys = df.map((r) => r.G3);
  return numericCols
    .map((c) => ({
      factor: String(c.key),
      label: c.label,
      correlation: Number(
        pearson(
          df.map((r) => Number(r[c.key])),
          ys
        ).toFixed(3)
      ),
    }))
    .sort((a, b) => a.correlation - b.correlation);
}

export type RiskLevel = 'High' | 'Medium' | 'Low';

export interface ScoredStudent extends UciStudentRecord {
  risk_score: number;
  risk_level: RiskLevel;
  risk_reasons: string;
}

export function riskScores(df: UciStudentRecord[]): ScoredStudent[] {
  return df.map((row) => {
    let score = 0;
    const reasons: string[] = [];

    if (row.G2 < PASS_MARK) {
      score += 32;
      reasons.push(`Low G2 (${row.G2}/20 < ${PASS_MARK})`);
    } else if (row.G2 < 12) {
      score += 12;
      reasons.push(`Borderline G2 (${row.G2}/20)`);
    }

    if (row.G1 < PASS_MARK) {
      score += 22;
      reasons.push(`Low G1 (${row.G1}/20 < ${PASS_MARK})`);
    }

    if (row.failures >= 2) {
      score += 30;
      reasons.push(`${row.failures} past class failures`);
    } else if (row.failures === 1) {
      score += 16;
      reasons.push('1 past class failure');
    }

    if (row.absences >= 15) {
      score += 18;
      reasons.push(`Very high absences (${row.absences})`);
    } else if (row.absences >= 8) {
      score += 10;
      reasons.push(`Elevated absences (${row.absences})`);
    }

    if (row.studytime === 1) {
      score += 10;
      reasons.push('Low weekly study time (<2h)');
    }

    if (row.higher === 'no') {
      score += 10;
      reasons.push('Not planning higher education');
    }

    if (row.goout >= 4 && row.studytime <= 2) {
      score += 8;
      reasons.push(`High outings (${row.goout}/5) with low study`);
    }

    const bounded = Math.min(100, score);
    const risk_level: RiskLevel = bounded >= 50 ? 'High' : bounded >= 25 ? 'Medium' : 'Low';

    return {
      ...row,
      risk_score: bounded,
      risk_level,
      risk_reasons: reasons.length > 0 ? reasons.join(' · ') : 'No major risk flags triggered',
    };
  });
}

export interface RiskValidationRow {
  risk_level: RiskLevel;
  students: number;
  failed: number;
  fail_rate: number;
}

export function riskValidation(scored: ScoredStudent[]): RiskValidationRow[] {
  const levels: RiskLevel[] = ['High', 'Medium', 'Low'];
  return levels.map((lvl) => {
    const subset = scored.filter((r) => r.risk_level === lvl);
    const failed = subset.filter((r) => r.G3 < PASS_MARK).length;
    const rate = subset.length > 0 ? (failed / subset.length) * 100 : 0;
    return {
      risk_level: lvl,
      students: subset.length,
      failed,
      fail_rate: Number(rate.toFixed(1)),
    };
  });
}

export function studyTips(row: ScoredStudent): string[] {
  const tips: string[] = [];

  if (row.G2 < PASS_MARK || row.G1 < PASS_MARK) {
    tips.push(
      `Prior grades (G1=${row.G1}, G2=${row.G2}) are near or below the pass mark (${PASS_MARK}). Start with a daily 30-minute fundamentals review and worked textbook examples.`
    );
  }
  if (row.studytime <= 2) {
    tips.push(
      `Weekly study time is currently at level ${row.studytime}. Increasing to at least level 3 (5–10 hrs/week) substantially improves predicted final performance.`
    );
  }
  if (row.absences >= 8) {
    tips.push(
      `Absences (${row.absences}) are high—recover missed lecture notes and prioritize consistent class attendance.`
    );
  }
  if (row.failures > 0) {
    tips.push(
      `${row.failures} past class failure(s) recorded—keep a dedicated mistake notebook for recurring errors and take weekly timed self-tests.`
    );
  }
  if (row.goout >= 4) {
    tips.push(
      `Outing frequency (${row.goout}/5) is high—limit weekday social outings before exams and protect two 40-minute deep-focus blocks per day.`
    );
  }
  if (row.famsup === 'no' && row.schoolsup === 'no') {
    tips.push(
      'Extra academic support is currently unavailable—schedule peer study check-ins or attend teacher office/doubt-clearing hours.'
    );
  }

  if (tips.length === 0) {
    tips.push(
      'Study habits and prior grades are well balanced—maintain consistency and practice full-length timed past papers.'
    );
  }
  return tips;
}

export function exportAtRiskCsv(rows: ScoredStudent[]): string {
  const headers = ['student_id', 'risk_level', 'risk_score', 'G1', 'G2', 'G3', 'result', 'failures', 'absences', 'studytime', 'risk_reasons'];
  const lines = [headers.join(',')];
  for (const r of rows) {
    const escapedReasons = `"${r.risk_reasons.replace(/"/g, '""')}"`;
    lines.push(
      [
        r.student_id,
        r.risk_level,
        r.risk_score,
        r.G1,
        r.G2,
        r.G3,
        r.result,
        r.failures,
        r.absences,
        r.studytime,
        escapedReasons,
      ].join(',')
    );
  }
  return lines.join('\n');
}
