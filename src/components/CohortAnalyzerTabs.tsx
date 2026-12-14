import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronRight,
  Columns,
  Download,
  Info,
  Layers,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Table2,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { PASS_MARK, UciStudentRecord } from '../lib/uciData';
import {
  EXPLORE_FACTORS,
  RiskLevel,
  correlationsWithoutGrades,
  exportAtRiskCsv,
  groupSummary,
  overviewStats,
  riskScores,
  riskValidation,
  studyTips,
} from '../lib/uciAnalysis';
import {
  PredictionMode,
  TrainedModelBundle,
  explainUciPrediction,
  predictUciStudent,
} from '../lib/uciModel';
import {
  GradeHistogramChart,
  HorizontalBarChart,
  PeriodTrendChart,
  VerticalBarChart,
} from './Charts';

export type CohortTabId = 'overview' | 'explore' | 'risk' | 'predict' | 'coach';

interface CohortAnalyzerTabsProps {
  records: UciStudentRecord[];
  isDemo: boolean;
  datasetName: string;
  predictionMode: PredictionMode;
  modelBundle: TrainedModelBundle;
}

const GRADE_BAND_ORDER = ['0-4', '5-9', '10-13', '14-16', '17-20'] as const;

export const CohortAnalyzerTabs: React.FC<CohortAnalyzerTabsProps> = ({
  records,
  isDemo,
  datasetName,
  predictionMode,
  modelBundle,
}) => {
  const [activeTab, setActiveTab] = useState<CohortTabId>('overview');

  // Tab 2 state
  const [selectedFactor, setSelectedFactor] = useState<string>('studytime');

  // Tab 3 state (Split-Screen Master-Detail)
  const [selectedLevels, setSelectedLevels] = useState<RiskLevel[]>(['High', 'Medium']);
  const [riskSearch, setRiskSearch] = useState<string>('');
  const [selectedRiskId, setSelectedRiskId] = useState<number | null>(null);
  const [riskViewMode, setRiskViewMode] = useState<'split' | 'table'>('split');

  // Tab 4 state (interactive predictor inputs initialized from training defaults)
  const [predInputs, setPredInputs] = useState<Record<string, number | string>>(() => ({
    G1: 11,
    G2: 11,
    studytime: 2,
    failures: 0,
    absences: 4,
    higher: 'yes',
    goout: 3,
    famsup: 'yes',
    schoolsup: 'no',
    internet: 'yes',
    health: 3,
    freetime: 3,
    Walc: 2,
  }));

  // Tab 5 state (Study coach Split-Screen Master-Detail)
  const scoredAll = useMemo(() => riskScores(records), [records]);
  const [coachStudentId, setCoachStudentId] = useState<number>(records[0]?.student_id ?? 1);
  const [coachSearch, setCoachSearch] = useState<string>('');

  const selectedCoachStudent =
    scoredAll.find((s) => s.student_id === coachStudentId) || scoredAll[0];

  const [whatIfStudy, setWhatIfStudy] = useState<number>(selectedCoachStudent?.studytime ?? 2);
  const [whatIfAbsences, setWhatIfAbsences] = useState<number>(selectedCoachStudent?.absences ?? 4);

  const handleSelectCoachStudent = (id: number) => {
    setCoachStudentId(id);
    const found = scoredAll.find((s) => s.student_id === id);
    if (found) {
      setWhatIfStudy(found.studytime);
      setWhatIfAbsences(found.absences);
    }
  };

  const stats = useMemo(() => overviewStats(records), [records]);
  const factorSummary = useMemo(
    () => groupSummary(records, selectedFactor),
    [records, selectedFactor]
  );
  const corrRows = useMemo(() => correlationsWithoutGrades(records), [records]);
  const validationRows = useMemo(() => riskValidation(scoredAll), [scoredAll]);

  const filteredRiskRows = useMemo(() => {
    return scoredAll
      .filter((r) => selectedLevels.includes(r.risk_level))
      .filter((r) => {
        if (!riskSearch.trim()) return true;
        const q = riskSearch.toLowerCase();
        return (
          String(r.student_id).includes(q) ||
          r.risk_reasons.toLowerCase().includes(q) ||
          r.risk_level.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.risk_score - a.risk_score);
  }, [scoredAll, selectedLevels, riskSearch]);

  const selectedRiskStudent = useMemo(() => {
    if (filteredRiskRows.length === 0) return null;
    if (selectedRiskId !== null) {
      const found = filteredRiskRows.find((r) => r.student_id === selectedRiskId);
      if (found) return found;
    }
    return filteredRiskRows[0] || null;
  }, [filteredRiskRows, selectedRiskId]);

  const filteredCoachStudents = useMemo(() => {
    if (!coachSearch.trim()) return scoredAll;
    const q = coachSearch.toLowerCase();
    return scoredAll.filter(
      (s) =>
        String(s.student_id).includes(q) ||
        s.risk_level.toLowerCase().includes(q) ||
        s.risk_reasons.toLowerCase().includes(q)
    );
  }, [scoredAll, coachSearch]);

  const handleDownloadRiskCsv = () => {
    const csv = exportAtRiskCsv(filteredRiskRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'at_risk_students.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const livePrediction = useMemo(
    () => predictUciStudent(modelBundle, predInputs),
    [modelBundle, predInputs]
  );
  const localDrivers = useMemo(
    () => explainUciPrediction(modelBundle, predInputs),
    [modelBundle, predInputs]
  );

  const coachBasePred = useMemo(() => {
    if (!selectedCoachStudent) return null;
    return predictUciStudent(
      modelBundle,
      selectedCoachStudent as unknown as Record<string, number | string>
    );
  }, [modelBundle, selectedCoachStudent]);

  const coachWhatIfPred = useMemo(() => {
    if (!selectedCoachStudent) return null;
    return predictUciStudent(modelBundle, {
      ...(selectedCoachStudent as unknown as Record<string, number | string>),
      studytime: whatIfStudy,
      absences: whatIfAbsences,
    });
  }, [modelBundle, selectedCoachStudent, whatIfStudy, whatIfAbsences]);

  const tabs: Array<{ id: CohortTabId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: '1. Overview', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'explore', label: '2. Explore Factors', icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'risk', label: '3. At-Risk Students', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'predict', label: '4. Grade Predictor', icon: <Brain className="w-3.5 h-3.5" /> },
    { id: 'coach', label: '5. Study Coach', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const maxAbsencesInCohort = Math.max(20, ...records.map((r) => r.absences));

  return (
    <div className="space-y-6">
      {/* Header + Honest Demo Warning */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              UCI Cohort ML Performance Analyzer
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600 mt-1">
              <span>Source: {datasetName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{stats.students} students</span>
              <span aria-hidden="true">·</span>
              <span>Scale 0–20 (Pass = {PASS_MARK})</span>
              <span aria-hidden="true">·</span>
              <span>
                Mode: {predictionMode === 'with_grades' ? 'With previous grades (G1, G2)' : 'Early warning (no G1/G2)'}
              </span>
            </div>
          </div>
        </div>

        {isDemo && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
            <div>
              <span className="font-semibold">Synthetic Demo Mode Active:</span> This cohort is deterministically generated synthetic data matching the UCI <code className="font-mono">student-mat.csv</code> schema for testing. Upload the real semicolon-separated UCI CSV in the sidebar for real school insights.
            </div>
          </div>
        )}
      </div>

      {/* 5-Tab Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[42px] px-3.5 py-2 rounded-t-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-blue-700 text-blue-800 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Modern Clean SaaS KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className="bg-gradient-to-b from-white to-slate-50/60 dark:from-slate-900 dark:to-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Cohort Size</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {stats.students}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Enrolled records</div>
            </div>
            <div className="bg-gradient-to-b from-white to-slate-50/60 dark:from-slate-900 dark:to-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Average Final Grade</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {stats.avgFinal.toFixed(1)} <span className="text-sm font-normal text-slate-400">/ 20</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Scale 0 to 20 pts</div>
            </div>
            <div className="bg-gradient-to-b from-white to-slate-50/60 dark:from-slate-900 dark:to-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Pass Rate (G3 ≥ {PASS_MARK})</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1">
                {stats.passRate.toFixed(1)}%
              </div>
              <div className="text-[11px] text-teal-600 mt-0.5">Above pass threshold</div>
            </div>
            <div className="bg-gradient-to-b from-white to-slate-50/60 dark:from-slate-900 dark:to-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Top Benchmark</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {stats.topScore} <span className="text-sm font-normal text-slate-400">/ 20</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Max score achieved</div>
            </div>
            <div className="bg-gradient-to-b from-white to-slate-50/60 dark:from-slate-900 dark:to-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs">
              <div className="text-xs font-medium text-slate-500">Average Absences</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {stats.avgAbsences.toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Days per school year</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
              <GradeHistogramChart records={records} />
            </div>
            <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
              <PeriodTrendChart g1={stats.g1Mean} g2={stats.g2Mean} g3={stats.g3Mean} />
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
            <VerticalBarChart
              title="Students per Final Grade Band (G3, 0–20)"
              maxY={Math.max(10, ...GRADE_BAND_ORDER.map((b) => records.filter((r) => r.grade_band === b).length))}
              color="#1e293b"
              data={GRADE_BAND_ORDER.map((band) => ({
                label: `Band ${band}`,
                value: records.filter((r) => r.grade_band === band).length,
                sublabel: band === '0-4' ? 'Critically low' : band === '17-20' ? 'Distinction' : undefined,
              }))}
            />
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-600 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 text-slate-500 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-800">Dataset Limitations Note:</span>{' '}
              In this cohort, <span className="font-mono tabular-nums font-medium">{stats.zeroGradeCount}</span> student(s) have <code className="font-mono">G3 = 0</code> (often a skipped final exam rather than true zero knowledge), which pulls down averages. Patterns reflect past observational data—correlation is not causation.
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXPLORE FACTORS (SPLIT-SCREEN MASTER-DETAIL) */}
      {activeTab === 'explore' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Master Factor Categories Column */}
            <div className="lg:col-span-4 bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-4 shadow-xs">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 tracking-tight flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-blue-700" />
                  <span>Analytical Factors</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Select a variable to inspect performance trends &amp; correlations.
                </p>
              </div>

              {/* Mobile quick factor select dropdown */}
              <div className="lg:hidden">
                <select
                  value={selectedFactor}
                  onChange={(e) => setSelectedFactor(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {EXPLORE_FACTORS.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Desktop Categorized Master List */}
              <div className="hidden lg:block space-y-3.5 max-h-[640px] overflow-y-auto pr-1">
                {[
                  {
                    category: 'Study Habits & Academic',
                    items: [
                      { key: 'studytime', label: 'Weekly Study Time', hint: '<2h to >10h' },
                      { key: 'failures', label: 'Past Failures', hint: '0 to 3+ failed' },
                      { key: 'absences_group', label: 'Absence Buckets', hint: '0, 1-5, 6-14, 15+' },
                    ],
                  },
                  {
                    category: 'Social & Lifestyle',
                    items: [
                      { key: 'goout', label: 'Going Out with Friends', hint: '1 (low) - 5 (high)' },
                      { key: 'Walc', label: 'Weekend Alcohol', hint: '1 (low) - 5 (high)' },
                      { key: 'Dalc', label: 'Workday Alcohol', hint: '1 (low) - 5 (high)' },
                      { key: 'health', label: 'Health Status', hint: '1 (bad) - 5 (good)' },
                      { key: 'freetime', label: 'Free Time After School', hint: '1 (low) - 5 (high)' },
                    ],
                  },
                  {
                    category: 'Family & Environment',
                    items: [
                      { key: 'higher', label: 'Wants Higher Education', hint: 'yes / no goal' },
                      { key: 'Medu', label: "Mother's Education", hint: '0 to 4 level' },
                      { key: 'famsup', label: 'Family Support', hint: 'yes / no' },
                      { key: 'schoolsup', label: 'Extra School Support', hint: 'yes / no' },
                      { key: 'internet', label: 'Home Internet Access', hint: 'yes / no' },
                      { key: 'address', label: 'Home Environment', hint: 'Urban vs Rural' },
                      { key: 'sex', label: 'Gender Demographic', hint: 'Female / Male' },
                    ],
                  },
                ].map((group) => (
                  <div key={group.category} className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-400 tracking-wider">
                      {group.category}
                    </div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const isSelected = selectedFactor === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setSelectedFactor(item.key)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between border ${
                              isSelected
                                ? 'bg-blue-50/80 text-blue-900 border-blue-600 font-semibold shadow-xs'
                                : 'bg-white text-slate-700 border-transparent hover:bg-slate-50 hover:border-slate-200'
                            }`}
                          >
                            <div>
                              <div>{item.label}</div>
                              <div className="text-[10px] text-slate-400 font-normal">{item.hint}</div>
                            </div>
                            <ChevronRight
                              className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                isSelected ? 'text-blue-700 translate-x-0.5' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Detail Charts Column */}
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Factor Analysis: {EXPLORE_FACTORS.find((f) => f.key === selectedFactor)?.label || selectedFactor}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Comparing average final grades and pass rates across cohort groups.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/30">
                    <VerticalBarChart
                      title="Average Final Grade (G3)"
                      maxY={20}
                      color="#1e293b"
                      data={factorSummary.map((r) => ({
                        label: r.group,
                        value: r.avg_final,
                        sublabel: `n=${r.students}`,
                      }))}
                    />
                  </div>
                  <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/30">
                    <VerticalBarChart
                      title="Pass Rate (% ≥ 10)"
                      maxY={100}
                      unit="%"
                      color="#0d9488"
                      data={factorSummary.map((r) => ({
                        label: r.group,
                        value: r.pass_rate,
                        sublabel: `n=${r.students}`,
                      }))}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
                <HorizontalBarChart
                  title="Pearson Correlation with Final Grade G3 (Habit & Demographic Drivers)"
                  symmetric
                  data={corrRows.map((c) => ({
                    label: c.label,
                    value: c.correlation,
                  }))}
                />
                <p className="text-xs text-slate-500 mt-3 pt-2 border-t border-slate-100">
                  Positive correlation indicates that higher values are statistically associated with stronger final grades. Correlation does not imply direct causation.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AT-RISK STUDENTS (SPLIT-SCREEN MASTER-DETAIL) */}
      {activeTab === 'risk' && (
        <div className="space-y-6">
          {/* Risk Tiers Summary Strip */}
          <div className="grid grid-cols-3 gap-3.5">
            {(['High', 'Medium', 'Low'] as RiskLevel[]).map((lvl) => {
              const count = scoredAll.filter((r) => r.risk_level === lvl).length;
              const colorCls =
                lvl === 'High'
                  ? 'text-rose-700'
                  : lvl === 'Medium'
                  ? 'text-amber-700'
                  : 'text-teal-700';
              return (
                <div
                  key={lvl}
                  className="bg-gradient-to-b from-white to-slate-50/60 dark:from-slate-900 dark:to-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs"
                >
                  <div className="text-xs font-medium text-slate-500">{lvl} Risk Students</div>
                  <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${colorCls}`}>
                    {count}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {((count / Math.max(1, scoredAll.length)) * 100).toFixed(0)}% of total cohort
                  </div>
                </div>
              );
            })}
          </div>

          {/* Master-Detail Controls Toolbar */}
          <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['High', 'Medium', 'Low'] as RiskLevel[]).map((lvl) => {
                const active = selectedLevels.includes(lvl);
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      setSelectedLevels((prev) =>
                        prev.includes(lvl)
                          ? prev.filter((x) => x !== lvl)
                          : [...prev, lvl]
                      )
                    }
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {lvl} Risk
                  </button>
                );
              })}
              <div className="relative">
                <input
                  type="text"
                  value={riskSearch}
                  onChange={(e) => setRiskSearch(e.target.value)}
                  placeholder="Search ID or flag reason..."
                  className="min-h-[38px] pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Split vs Table View Toggle */}
              <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setRiskViewMode('split')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    riskViewMode === 'split'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Columns className="w-3.5 h-3.5" />
                  <span>Master-Detail</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRiskViewMode('table')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    riskViewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>Table View</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadRiskCsv}
                disabled={filteredRiskRows.length === 0}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-45 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV ({filteredRiskRows.length})</span>
              </button>
            </div>
          </div>

          {/* SPLIT-SCREEN MASTER-DETAIL VIEW */}
          {riskViewMode === 'split' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Master Column: At-Risk Student List */}
              <div className="lg:col-span-5 bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                  <span className="font-semibold text-slate-900">
                    Flagged Students ({filteredRiskRows.length})
                  </span>
                  <span className="text-slate-500 text-[11px]">Ranked by risk score</span>
                </div>

                {filteredRiskRows.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No students match the current risk tiers or search query.
                  </div>
                ) : (
                  <div className="max-h-[560px] overflow-y-auto space-y-2 pr-1">
                    {filteredRiskRows.map((r) => {
                      const isSelected = selectedRiskStudent?.student_id === r.student_id;
                      const tierBadgeClass =
                        r.risk_level === 'High'
                          ? 'text-rose-700 bg-rose-50 border-rose-200'
                          : r.risk_level === 'Medium'
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : 'text-teal-700 bg-teal-50 border-teal-200';
                      return (
                        <button
                          key={r.student_id}
                          type="button"
                          onClick={() => setSelectedRiskId(r.student_id)}
                          className={`w-full text-left p-3 rounded-lg border transition-all ${
                            isSelected
                              ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 shadow-xs ring-1 ring-blue-600/30'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-xs text-slate-900">
                              Student #{r.student_id}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${tierBadgeClass}`}
                            >
                              {r.risk_level} Risk
                            </span>
                          </div>

                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                            <span>Score: <strong className="font-mono tabular-nums">{r.risk_score}</strong>/100</span>
                            <span className="text-slate-400">·</span>
                            <span>Failures: <strong className="font-mono tabular-nums">{r.failures}</strong></span>
                            <span className="text-slate-400">·</span>
                            <span>Abs: <strong className="font-mono tabular-nums">{r.absences}</strong></span>
                            <span className="text-slate-400">·</span>
                            <span>G2: <strong className="font-mono tabular-nums">{r.G2}/20</strong></span>
                          </div>

                          {/* Subtle risk score indicator bar */}
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mt-2">
                            <div
                              className={`h-full rounded-full ${
                                r.risk_level === 'High'
                                  ? 'bg-rose-600'
                                  : r.risk_level === 'Medium'
                                  ? 'bg-amber-500'
                                  : 'bg-teal-600'
                              }`}
                              style={{ width: `${r.risk_score}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Detail Column: Deep Inspection of Selected Student */}
              <div className="lg:col-span-7 bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-5">
                {selectedRiskStudent ? (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900 font-mono">
                            Student #{selectedRiskStudent.student_id}
                          </h3>
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${
                              selectedRiskStudent.risk_level === 'High'
                                ? 'text-rose-700 bg-rose-50 border-rose-200'
                                : selectedRiskStudent.risk_level === 'Medium'
                                ? 'text-amber-700 bg-amber-50 border-amber-200'
                                : 'text-teal-700 bg-teal-50 border-teal-200'
                            }`}
                          >
                            {selectedRiskStudent.risk_level} Risk Level
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Calculated Risk Score: <span className="font-mono font-bold text-slate-900">{selectedRiskStudent.risk_score}</span> / 100
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          handleSelectCoachStudent(selectedRiskStudent.student_id);
                          setActiveTab('coach');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-900 text-xs font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                        <span>Simulate in Study Coach</span>
                        <ArrowRight className="w-3 h-3 text-blue-700" />
                      </button>
                    </div>

                    {/* Academic Performance Checkpoints */}
                    <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-xl">
                      <div>
                        <div className="text-[11px] text-slate-500">Period 1 (G1)</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                          {selectedRiskStudent.G1} / 20
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Period 2 (G2)</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                          {selectedRiskStudent.G2} / 20
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Final (G3)</div>
                        <div
                          className={`text-lg font-bold font-mono tabular-nums ${
                            selectedRiskStudent.G3 >= PASS_MARK ? 'text-teal-700' : 'text-rose-700'
                          }`}
                        >
                          {selectedRiskStudent.G3} / 20{' '}
                          <span className="text-xs font-normal">
                            ({selectedRiskStudent.G3 >= PASS_MARK ? 'Pass' : 'Fail'})
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Transparent Flag Reasons */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-900 tracking-tight">
                        Primary Warning Reasons Flagged
                      </div>
                      <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-xs text-amber-950 space-y-1">
                        {selectedRiskStudent.risk_reasons.split(', ').map((reason, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <span className="text-amber-700 font-bold leading-none mt-0.5">•</span>
                            <span>{reason}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Multi-Factor Context Grid */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-900 tracking-tight">
                        Behavioral &amp; Environmental Factors
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">Weekly Study Time</span>
                          <span className="font-mono font-bold text-slate-900">
                            Level {selectedRiskStudent.studytime}
                          </span>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">Past Failures</span>
                          <span className="font-mono font-bold text-slate-900">
                            {selectedRiskStudent.failures} classes
                          </span>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">School Absences</span>
                          <span className="font-mono font-bold text-slate-900">
                            {selectedRiskStudent.absences} days
                          </span>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">Weekend Alcohol</span>
                          <span className="font-mono font-bold text-slate-900">
                            Level {selectedRiskStudent.Walc} / 5
                          </span>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">Higher Ed Ambition</span>
                          <span className="font-medium text-slate-900">
                            {selectedRiskStudent.higher === 'yes' ? 'Yes' : 'No'}
                          </span>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">Family Support</span>
                          <span className="font-medium text-slate-900">
                            {selectedRiskStudent.famsup === 'yes' ? 'Yes' : 'No'}
                          </span>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">Social Outings</span>
                          <span className="font-mono font-bold text-slate-900">
                            Level {selectedRiskStudent.goout} / 5
                          </span>
                        </div>
                        <div className="p-2.5 bg-white border border-slate-200 rounded-lg">
                          <span className="text-[11px] text-slate-500 block">Home Internet</span>
                          <span className="font-medium text-slate-900">
                            {selectedRiskStudent.internet === 'yes' ? 'Connected' : 'None'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-12 text-center text-xs text-slate-500">
                    Select a student from the list on the left to inspect detailed indicators.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TABLE VIEW FALLBACK */}
          {riskViewMode === 'table' && (
            <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-xs">
              <div className="overflow-x-auto max-h-96 overflow-y-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">ID</th>
                      <th className="py-2.5 px-3 font-medium">Risk Tier</th>
                      <th className="py-2.5 px-3 font-medium text-right">Score</th>
                      <th className="py-2.5 px-3 font-medium text-right">G1</th>
                      <th className="py-2.5 px-3 font-medium text-right">G2</th>
                      <th className="py-2.5 px-3 font-medium text-right">G3</th>
                      <th className="py-2.5 px-3 font-medium text-right">Fail</th>
                      <th className="py-2.5 px-3 font-medium text-right">Abs</th>
                      <th className="py-2.5 px-3 font-medium">Transparent Flag Reasons</th>
                      <th className="py-2.5 px-3 font-medium text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRiskRows.slice(0, 100).map((r) => (
                      <tr key={r.student_id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-800 font-semibold">
                          #{r.student_id}
                        </td>
                        <td className="py-2 px-3 font-semibold">
                          <span
                            className={
                              r.risk_level === 'High'
                                ? 'text-rose-700'
                                : r.risk_level === 'Medium'
                                ? 'text-amber-700'
                                : 'text-teal-700'
                            }
                          >
                            {r.risk_level}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          {r.risk_score}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{r.G1}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{r.G2}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{r.G3}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{r.failures}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{r.absences}</td>
                        <td className="py-2 px-3 text-slate-600">{r.risk_reasons}</td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectCoachStudent(r.student_id);
                              setActiveTab('coach');
                            }}
                            className="text-blue-700 hover:text-blue-900 font-medium text-[11px]"
                          >
                            Coach
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
            <VerticalBarChart
              title="Empirical Rule Validation: How Often Did Flagged Students Really Fail (G3 < 10)?"
              maxY={100}
              unit="%"
              color="#dc2626"
              data={validationRows.map((v) => ({
                label: `${v.risk_level} Risk`,
                value: v.fail_rate,
                sublabel: `${v.failed}/${v.students} failed`,
              }))}
            />
          </div>
        </div>
      )}

      {/* TAB 4: GRADE PREDICTOR */}
      {activeTab === 'predict' && (
        <div className="space-y-6">
          {/* Evaluation Metrics & No-Leakage Proof */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Random Forest Evaluation ({predictionMode === 'with_grades' ? 'With G1 & G2' : 'Early Warning — No Prior Grades'})
                </h3>
                <p className="text-xs text-slate-500">
                  Stratified 80/20 split ({modelBundle.metrics.trainSize} train / {modelBundle.metrics.testSize} test) + 5-fold CV · Preprocessing fit strictly on training data (zero leakage).
                </p>
              </div>
              <div
                className={`text-xs font-medium px-3 py-1 rounded-md ${
                  modelBundle.metrics.beatsBaseline
                    ? 'bg-teal-50 text-teal-800 border border-teal-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {modelBundle.metrics.beatsBaseline
                  ? 'Model beats simple baseline MAE'
                  : 'Baseline is competitive on this split'}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Test MAE</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {modelBundle.metrics.mae} pts
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  5-CV: {modelBundle.metrics.cvMae}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Baseline MAE</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-700">
                  {modelBundle.metrics.baselineMae} pts
                </div>
                <div className="text-[11px] text-slate-500 truncate" title={modelBundle.metrics.baselineName}>
                  {modelBundle.metrics.baselineName}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Test RMSE</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {modelBundle.metrics.rmse}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  5-CV: {modelBundle.metrics.cvRmse}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Test R²</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {modelBundle.metrics.r2}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  5-CV: {modelBundle.metrics.cvR2}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Pass/Fail Acc</div>
                <div className="text-lg font-bold font-mono tabular-nums text-teal-700">
                  {(modelBundle.metrics.accuracy * 100).toFixed(0)}%
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  5-CV: {(modelBundle.metrics.cvAccuracy * 100).toFixed(0)}%
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Fail Recall</div>
                <div className="text-lg font-bold font-mono tabular-nums text-rose-700">
                  {(modelBundle.metrics.failRecall * 100).toFixed(0)}%
                </div>
                <div className="text-[11px] text-slate-500">Failing students caught</div>
              </div>
            </div>
          </div>

          {/* Interactive Predictor + Live Output */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">
                Test a Student Profile
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {predictionMode === 'with_grades' && (
                  <>
                    <div>
                      <div className="flex justify-between text-xs text-slate-700 mb-1">
                        <span>First Period Grade (G1)</span>
                        <span className="font-mono font-semibold">{predInputs.G1}/20</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={Number(predInputs.G1)}
                        onChange={(e) =>
                          setPredInputs((p) => ({ ...p, G1: Number(e.target.value) }))
                        }
                        className="w-full accent-blue-700"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-slate-700 mb-1">
                        <span>Second Period Grade (G2)</span>
                        <span className="font-mono font-semibold">{predInputs.G2}/20</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={Number(predInputs.G2)}
                        onChange={(e) =>
                          setPredInputs((p) => ({ ...p, G2: Number(e.target.value) }))
                        }
                        className="w-full accent-blue-700"
                      />
                    </div>
                  </>
                )}

                <div>
                  <div className="flex justify-between text-xs text-slate-700 mb-1">
                    <span>Weekly Study Time (1: &lt;2h to 4: &gt;10h)</span>
                    <span className="font-mono font-semibold">{predInputs.studytime}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    value={Number(predInputs.studytime)}
                    onChange={(e) =>
                      setPredInputs((p) => ({ ...p, studytime: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-700 mb-1">
                    <span>Past Class Failures</span>
                    <span className="font-mono font-semibold">{predInputs.failures}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    value={Number(predInputs.failures)}
                    onChange={(e) =>
                      setPredInputs((p) => ({ ...p, failures: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-700 mb-1">
                    <span>School Absences</span>
                    <span className="font-mono font-semibold">{predInputs.absences}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={maxAbsencesInCohort}
                    value={Number(predInputs.absences)}
                    onChange={(e) =>
                      setPredInputs((p) => ({ ...p, absences: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-700 mb-1">
                    <span>Going Out with Friends (1-5)</span>
                    <span className="font-mono font-semibold">{predInputs.goout}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={Number(predInputs.goout)}
                    onChange={(e) =>
                      setPredInputs((p) => ({ ...p, goout: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-700 mb-1">
                    Wants Higher Education
                  </label>
                  <select
                    value={String(predInputs.higher)}
                    onChange={(e) =>
                      setPredInputs((p) => ({ ...p, higher: e.target.value }))
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="yes">yes</option>
                    <option value="no">no</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-700 mb-1">
                    Family Educational Support
                  </label>
                  <select
                    value={String(predInputs.famsup)}
                    onChange={(e) =>
                      setPredInputs((p) => ({ ...p, famsup: e.target.value }))
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="yes">yes</option>
                    <option value="no">no</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <div className="text-xs text-slate-500">Predicted Final Grade (G3)</div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {livePrediction.grade.toFixed(1)}{' '}
                  <span className="text-base font-normal text-slate-500">/ 20</span>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                  Forest spread: {livePrediction.lowGrade.toFixed(1)} – {livePrediction.highGrade.toFixed(1)}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">Chance of Passing (G3 ≥ {PASS_MARK})</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {Math.round(livePrediction.passProb * 100)}%
                  </span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      livePrediction.passProb >= 0.5 ? 'bg-teal-600' : 'bg-rose-600'
                    }`}
                    style={{ width: `${Math.round(livePrediction.passProb * 100)}%` }}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-900 mb-2">
                  Local Drivers (Compared to Training Default)
                </div>
                {localDrivers.length === 0 ? (
                  <p className="text-xs text-slate-500">Near cohort average profile.</p>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {localDrivers.map((d) => (
                      <div key={d.feature} className="flex items-center justify-between">
                        <span className="text-slate-700 truncate pr-2">
                          {d.label} ({d.studentValue})
                        </span>
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            d.impactPts >= 0 ? 'text-teal-700' : 'text-rose-700'
                          }`}
                        >
                          {d.impactPts >= 0 ? `+${d.impactPts}` : d.impactPts} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <HorizontalBarChart
              title="Top 10 Most Important Features in Random Forest"
              unit="%"
              data={modelBundle.importances.slice(0, 10).map((f) => ({
                label: f.label,
                value: f.importance,
              }))}
            />
          </div>
        </div>
      )}

      {/* TAB 5: STUDY COACH (SPLIT-SCREEN MASTER-DETAIL) */}
      {activeTab === 'coach' && selectedCoachStudent && coachBasePred && coachWhatIfPred && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Master Column: Student Selector List */}
            <div className="lg:col-span-4 bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 tracking-tight flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-blue-700" />
                  <span>Cohort Students</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Pick a student to simulate habit changes.
                </p>
              </div>

              {/* Search input for students */}
              <div className="relative">
                <input
                  type="text"
                  value={coachSearch}
                  onChange={(e) => setCoachSearch(e.target.value)}
                  placeholder="Search student #ID..."
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
              </div>

              {/* Scrollable Master Student List */}
              <div className="max-h-[580px] overflow-y-auto space-y-1.5 pr-1">
                {filteredCoachStudents.slice(0, 120).map((s) => {
                  const isSelected = selectedCoachStudent.student_id === s.student_id;
                  const tierBadge =
                    s.risk_level === 'High'
                      ? 'text-rose-700 bg-rose-50 border-rose-200'
                      : s.risk_level === 'Medium'
                      ? 'text-amber-700 bg-amber-50 border-amber-200'
                      : 'text-teal-700 bg-teal-50 border-teal-200';
                  return (
                    <button
                      key={s.student_id}
                      type="button"
                      onClick={() => handleSelectCoachStudent(s.student_id)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all text-xs flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 shadow-xs font-semibold'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="font-mono text-slate-900">
                          Student #{s.student_id}
                        </div>
                        <div className="text-[10px] text-slate-500 font-normal">
                          G2: <span className="font-mono tabular-nums">{s.G2}/20</span> · Study: Level {s.studytime}
                        </div>
                      </div>

                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${tierBadge}`}>
                        {s.risk_level}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detail Column: What-If Habit Simulator */}
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      What-If Simulator: Student #{selectedCoachStudent.student_id}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Adjust weekly study hours and school absences below to simulate predicted grade changes.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="p-3.5 bg-gradient-to-b from-white to-slate-50/60 border border-slate-200/80 rounded-xl">
                    <div className="text-[11px] font-medium text-slate-500">Current Risk Status</div>
                    <div
                      className={`text-lg font-bold mt-1 ${
                        selectedCoachStudent.risk_level === 'High'
                          ? 'text-rose-700'
                          : selectedCoachStudent.risk_level === 'Medium'
                          ? 'text-amber-700'
                          : 'text-teal-700'
                      }`}
                    >
                      {selectedCoachStudent.risk_level} Risk
                    </div>
                  </div>
                  <div className="p-3.5 bg-gradient-to-b from-white to-slate-50/60 border border-slate-200/80 rounded-xl">
                    <div className="text-[11px] font-medium text-slate-500">Baseline Predicted Grade</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                      {coachBasePred.grade.toFixed(1)} / 20
                    </div>
                  </div>
                  <div className="p-3.5 bg-gradient-to-b from-white to-slate-50/60 border border-slate-200/80 rounded-xl">
                    <div className="text-[11px] font-medium text-slate-500">Baseline Pass Chance</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-teal-700 mt-1">
                      {Math.round(coachBasePred.passProb * 100)}%
                    </div>
                  </div>
                </div>

                {/* Interactive Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                  <div className="p-4 bg-slate-50/50 border border-slate-200/80 rounded-xl space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-slate-700">
                      <span>What-If Weekly Study Level</span>
                      <span className="font-mono text-blue-700 tabular-nums">Level {whatIfStudy} / 4</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={4}
                      value={whatIfStudy}
                      onChange={(e) => setWhatIfStudy(Number(e.target.value))}
                      className="w-full accent-blue-700 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>&lt;2h/wk</span>
                      <span>2–5h</span>
                      <span>5–10h</span>
                      <span>&gt;10h/wk</span>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50/50 border border-slate-200/80 rounded-xl space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-slate-700">
                      <span>What-If Absences Target</span>
                      <span className="font-mono text-blue-700 tabular-nums">{whatIfAbsences} days</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={maxAbsencesInCohort}
                      value={whatIfAbsences}
                      onChange={(e) => setWhatIfAbsences(Number(e.target.value))}
                      className="w-full accent-blue-700 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>0 absences</span>
                      <span>Target: {whatIfAbsences}</span>
                      <span>{maxAbsencesInCohort} max</span>
                    </div>
                  </div>
                </div>

                {/* Outcome Comparison Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 bg-gradient-to-br from-blue-50/80 to-indigo-50/40 border border-blue-200 rounded-xl">
                    <div className="text-xs font-medium text-blue-900">Projected Final Grade (G3)</div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-bold font-mono tabular-nums text-blue-950">
                        {coachWhatIfPred.grade.toFixed(1)} / 20
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums font-semibold ${
                          coachWhatIfPred.grade - coachBasePred.grade >= 0 ? 'text-teal-700' : 'text-rose-700'
                        }`}
                      >
                        ({coachWhatIfPred.grade - coachBasePred.grade >= 0 ? '+' : ''}
                        {(coachWhatIfPred.grade - coachBasePred.grade).toFixed(1)} pts)
                      </span>
                    </div>
                  </div>

                  <div className="p-4 bg-gradient-to-br from-teal-50/80 to-emerald-50/40 border border-teal-200 rounded-xl">
                    <div className="text-xs font-medium text-teal-900">Projected Pass Probability</div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-bold font-mono tabular-nums text-teal-950">
                        {Math.round(coachWhatIfPred.passProb * 100)}%
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums font-semibold ${
                          coachWhatIfPred.passProb - coachBasePred.passProb >= 0 ? 'text-teal-700' : 'text-rose-700'
                        }`}
                      >
                        ({coachWhatIfPred.passProb - coachBasePred.passProb >= 0 ? '+' : ''}
                        {Math.round((coachWhatIfPred.passProb - coachBasePred.passProb) * 100)} pts)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Personalized Study Tips Card */}
              <div className="bg-white border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-3 shadow-xs">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Personalized Study Coach Recommendations</span>
                </h4>
                <ul className="space-y-2 text-xs text-slate-700">
                  {studyTips(selectedCoachStudent).map((tip, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
