export type GradingScaleKey =
  | 'percentage'
  | 'cgpa10'
  | 'gpa4'
  | 'ib7'
  | 'uci20'
  | 'custom';

export interface ScaleConfig {
  key: GradingScaleKey;
  label: string;
  defaultMax: number;
  step: number;
  unit: string;
}

export const GRADING_SCALES: Record<GradingScaleKey, ScaleConfig> = {
  percentage: {
    key: 'percentage',
    label: 'Percentage (0–100%)',
    defaultMax: 100,
    step: 1,
    unit: '%',
  },
  cgpa10: {
    key: 'cgpa10',
    label: 'CGPA (0–10 Scale)',
    defaultMax: 10,
    step: 0.1,
    unit: 'CGPA',
  },
  gpa4: {
    key: 'gpa4',
    label: 'US / Global GPA (0–4.0)',
    defaultMax: 4,
    step: 0.1,
    unit: 'GPA',
  },
  ib7: {
    key: 'ib7',
    label: 'IB Scale (1–7 Points)',
    defaultMax: 7,
    step: 1,
    unit: '/7',
  },
  uci20: {
    key: 'uci20',
    label: '20-Point Scale (UCI / French Bac 0–20)',
    defaultMax: 20,
    step: 1,
    unit: '/20',
  },
  custom: {
    key: 'custom',
    label: 'Custom Max Marks (e.g. /80, /70, /50)',
    defaultMax: 80,
    step: 1,
    unit: 'pts',
  },
};

export interface BoardInfo {
  id: string;
  name: string;
  category: 'India National' | 'India State' | 'Global International' | 'Regional / University' | 'Custom';
  defaultScale: GradingScaleKey;
  passPercent: number;
  description: string;
}

export const BOARDS: BoardInfo[] = [
  {
    id: 'CBSE',
    name: 'CBSE (India & Global CBSE Schools)',
    category: 'India National',
    defaultScale: 'percentage',
    passPercent: 33,
    description: 'NCERT curriculum followed across India, UAE, Singapore, and global CBSE schools.',
  },
  {
    id: 'ICSE',
    name: 'ICSE / ISC (CISCE Council)',
    category: 'India National',
    defaultScale: 'percentage',
    passPercent: 35,
    description: 'ICSE for Class 1–10 and ISC for Class 11–12 across India and abroad.',
  },
  {
    id: 'STATE',
    name: 'Indian State Board (All 28 States & 8 UTs)',
    category: 'India State',
    defaultScale: 'percentage',
    passPercent: 35,
    description: 'Automatically maps to your State Board (MSBSHSE, UPMSP, BSEB, RBSE, GSEB, TN, KSEAB, etc.).',
  },
  {
    id: 'NIOS',
    name: 'NIOS (National Institute of Open Schooling)',
    category: 'India National',
    defaultScale: 'percentage',
    passPercent: 33,
    description: 'Flexible secondary & senior secondary board.',
  },
  {
    id: 'IB',
    name: 'IB (International Baccalaureate PYP / MYP / DP)',
    category: 'Global International',
    defaultScale: 'ib7',
    passPercent: 45,
    description: 'Worldwide International Baccalaureate curriculum (Grades 1–12).',
  },
  {
    id: 'IGCSE',
    name: 'Cambridge IGCSE / O-Level / A-Level',
    category: 'Global International',
    defaultScale: 'percentage',
    passPercent: 40,
    description: 'Cambridge Assessment International Education across 160+ countries.',
  },
  {
    id: 'UK_GCSE',
    name: 'UK National Curriculum / GCSE / A-Levels',
    category: 'Global International',
    defaultScale: 'percentage',
    passPercent: 40,
    description: 'AQA, Edexcel, OCR and UK Key Stages / Sixth Form.',
  },
  {
    id: 'US_CORE',
    name: 'US Common Core / High School / AP',
    category: 'Global International',
    defaultScale: 'gpa4',
    passPercent: 60,
    description: 'US K-12, Honors, and Advanced Placement grading.',
  },
  {
    id: 'AUS_ACARA',
    name: 'Australia ACARA / HSC / VCE',
    category: 'Global International',
    defaultScale: 'percentage',
    passPercent: 50,
    description: 'Australian Foundation to Year 12 curriculum.',
  },
  {
    id: 'SG_MOE',
    name: 'Singapore MOE (PSLE / GCE O & A-Level)',
    category: 'Global International',
    defaultScale: 'percentage',
    passPercent: 50,
    description: 'Singapore Ministry of Education primary, secondary & JC.',
  },
  {
    id: 'EU_EB',
    name: 'European / French Baccalauréat / German Abitur',
    category: 'Global International',
    defaultScale: 'uci20',
    passPercent: 50,
    description: '20-point European and international secondary systems.',
  },
  {
    id: 'UNIVERSITY',
    name: 'University / Undergraduate Degree (BSc / BTech / BA / BCom)',
    category: 'Regional / University',
    defaultScale: 'cgpa10',
    passPercent: 40,
    description: 'College semester courses, GPA/CGPA and technical subjects.',
  },
  {
    id: 'CUSTOM',
    name: 'Other / Custom World Board',
    category: 'Custom',
    defaultScale: 'percentage',
    passPercent: 35,
    description: 'Enter any country, province, or school board anywhere in the world.',
  },
];

export const GLOBAL_COUNTRIES_AND_REGIONS = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Singapore',
  'United Arab Emirates (UAE)',
  'Germany / Europe',
  'Japan',
  'Other Country / Global',
];

export interface StateBoardMapping {
  state: string;
  boardName: string;
  shortCode: string;
  textbookPublisher: string;
  passPercent: number;
}

export const INDIAN_STATES_AND_BOARDS: StateBoardMapping[] = [
  { state: 'Andhra Pradesh', boardName: 'BSEAP / BIEAP (Andhra Pradesh Board)', shortCode: 'BSEAP', textbookPublisher: 'SCERT Andhra Pradesh', passPercent: 35 },
  { state: 'Arunachal Pradesh', boardName: 'Arunachal Pradesh Directorate (CBSE/NCERT)', shortCode: 'APSB', textbookPublisher: 'SCERT Arunachal / NCERT', passPercent: 33 },
  { state: 'Assam', boardName: 'SEBA / AHSEC (Assam State Board)', shortCode: 'SEBA', textbookPublisher: 'SCERT Assam Textbooks', passPercent: 30 },
  { state: 'Bihar', boardName: 'BSEB (Bihar School Examination Board)', shortCode: 'BSEB', textbookPublisher: 'SCERT Bihar (BSTBPC)', passPercent: 30 },
  { state: 'Chhattisgarh', boardName: 'CGBSE (Chhattisgarh Board)', shortCode: 'CGBSE', textbookPublisher: 'SCERT Chhattisgarh', passPercent: 33 },
  { state: 'Goa', boardName: 'GBSHSE (Goa Board)', shortCode: 'GBSHSE', textbookPublisher: 'Goa Board / Balbharati', passPercent: 33 },
  { state: 'Gujarat', boardName: 'GSEB (Gujarat Secondary & Higher Secondary Board)', shortCode: 'GSEB', textbookPublisher: 'GCERT / GSSTB', passPercent: 33 },
  { state: 'Haryana', boardName: 'HBSE (Board of School Education Haryana)', shortCode: 'HBSE', textbookPublisher: 'SCERT Haryana / NCERT', passPercent: 33 },
  { state: 'Himachal Pradesh', boardName: 'HPBOSE (Himachal Pradesh Board)', shortCode: 'HPBOSE', textbookPublisher: 'HPBOSE / NCERT', passPercent: 33 },
  { state: 'Jharkhand', boardName: 'JAC (Jharkhand Academic Council)', shortCode: 'JAC', textbookPublisher: 'JCERT Jharkhand', passPercent: 33 },
  { state: 'Karnataka', boardName: 'KSEAB (Karnataka SSLC / PUC Board)', shortCode: 'KSEAB', textbookPublisher: 'KTBS Karnataka', passPercent: 35 },
  { state: 'Kerala', boardName: 'Kerala Pareeksha Bhavan / DHSE', shortCode: 'KBPE', textbookPublisher: 'SCERT Kerala', passPercent: 30 },
  { state: 'Madhya Pradesh', boardName: 'MPBSE (Madhya Pradesh Board)', shortCode: 'MPBSE', textbookPublisher: 'MP Textbook Corp / NCERT', passPercent: 33 },
  { state: 'Maharashtra', boardName: 'MSBSHSE (Maharashtra SSC / HSC Board)', shortCode: 'MSBSHSE', textbookPublisher: 'Balbharati (Maharashtra State Bureau)', passPercent: 35 },
  { state: 'Manipur', boardName: 'BSEM / COHSEM (Manipur Board)', shortCode: 'BSEM', textbookPublisher: 'BOSEM Manipur', passPercent: 33 },
  { state: 'Meghalaya', boardName: 'MBOSE (Meghalaya Board)', shortCode: 'MBOSE', textbookPublisher: 'MBOSE Textbooks', passPercent: 33 },
  { state: 'Mizoram', boardName: 'MBSE (Mizoram Board)', shortCode: 'MBSE', textbookPublisher: 'SCERT Mizoram', passPercent: 33 },
  { state: 'Nagaland', boardName: 'NBSE (Nagaland Board)', shortCode: 'NBSE', textbookPublisher: 'NBSE / SCERT', passPercent: 33 },
  { state: 'Odisha', boardName: 'BSE / CHSE Odisha', shortCode: 'BSE Odisha', textbookPublisher: 'OSEPA / Odisha State Bureau', passPercent: 30 },
  { state: 'Punjab', boardName: 'PSEB (Punjab School Education Board)', shortCode: 'PSEB', textbookPublisher: 'PSEB Mohali Textbooks', passPercent: 33 },
  { state: 'Rajasthan', boardName: 'RBSE (Board of Secondary Education Rajasthan)', shortCode: 'RBSE', textbookPublisher: 'Rajasthan State Textbook Board', passPercent: 33 },
  { state: 'Sikkim', boardName: 'Sikkim State Board / SCERT', shortCode: 'SBSE', textbookPublisher: 'SCERT Sikkim / NCERT', passPercent: 33 },
  { state: 'Tamil Nadu', boardName: 'TN DGE (Tamil Nadu State Board)', shortCode: 'TN DGE', textbookPublisher: 'Samacheer Kalvi (TN Textbook Corp)', passPercent: 35 },
  { state: 'Telangana', boardName: 'BSE Telangana / TSBIE', shortCode: 'BSET', textbookPublisher: 'SCERT Telangana', passPercent: 35 },
  { state: 'Tripura', boardName: 'TBSE (Tripura Board)', shortCode: 'TBSE', textbookPublisher: 'SCERT Tripura', passPercent: 33 },
  { state: 'Uttar Pradesh', boardName: 'UPMSP (UP Board Prayagraj)', shortCode: 'UPMSP', textbookPublisher: 'UPMSP / SCERT Uttar Pradesh', passPercent: 33 },
  { state: 'Uttarakhand', boardName: 'UBSE (Uttarakhand Board)', shortCode: 'UBSE', textbookPublisher: 'SCERT Uttarakhand', passPercent: 33 },
  { state: 'West Bengal', boardName: 'WBBSE / WBCHSE (West Bengal Board)', shortCode: 'WBBSE', textbookPublisher: 'WBBSE Paschimbanga Textbooks', passPercent: 30 },
  { state: 'Delhi (NCT)', boardName: 'DBSE / DoE Delhi', shortCode: 'DBSE', textbookPublisher: 'SCERT Delhi / NCERT', passPercent: 33 },
  { state: 'Jammu & Kashmir', boardName: 'JKBOSE (J&K State Board)', shortCode: 'JKBOSE', textbookPublisher: 'JKBOSE Textbooks', passPercent: 33 },
  { state: 'Chandigarh', boardName: 'Chandigarh Education Dept / CBSE', shortCode: 'CHB', textbookPublisher: 'SCERT Chandigarh / NCERT', passPercent: 33 },
  { state: 'Puducherry', boardName: 'Puducherry Directorate (TN / CBSE Pattern)', shortCode: 'DSE Puducherry', textbookPublisher: 'Samacheer / NCERT', passPercent: 35 },
  { state: 'Ladakh', boardName: 'JKBOSE / Ladakh Education Board', shortCode: 'JKBOSE', textbookPublisher: 'JKBOSE / NCERT', passPercent: 33 },
  { state: 'Andaman & Nicobar Islands', boardName: 'A&N Education Dept / CBSE', shortCode: 'ANDE', textbookPublisher: 'NCERT / Tamil Nadu Pattern', passPercent: 33 },
  { state: 'Dadra & Nagar Haveli and Daman & Diu', boardName: 'GSEB / DNHDD Education Board', shortCode: 'GSEB', textbookPublisher: 'GCERT / Balbharati', passPercent: 33 },
  { state: 'Lakshadweep', boardName: 'Kerala SCERT / Lakshadweep Education', shortCode: 'SCERT KL', textbookPublisher: 'SCERT Kerala', passPercent: 33 },
];

export function getStateBoardDetails(stateName: string): StateBoardMapping {
  return (
    INDIAN_STATES_AND_BOARDS.find((s) => s.state === stateName) || {
      state: stateName,
      boardName: `${stateName} State Board`,
      shortCode: 'STATE',
      textbookPublisher: `${stateName} State Textbook Bureau`,
      passPercent: 33,
    }
  );
}

export const STANDARDS = [
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10 (Board)',
  'Class 11',
  'Class 12 (Board)',
  'Undergraduate Year 1',
  'Undergraduate Year 2',
  'Undergraduate Year 3',
  'Undergraduate Year 4',
];

export const STREAMS = [
  'General / All Core Subjects',
  'Science (PCM - Physics, Chem, Maths)',
  'Science (PCB - Physics, Chem, Biology)',
  'Science (PCMB)',
  'Computer Science / AI & Data',
  'Commerce (Accounts, Business, Economics)',
  'Arts / Humanities',
];

export function getPassThresholdPercent(boardId: string, stateName: string): number {
  if (boardId === 'STATE') {
    return getStateBoardDetails(stateName).passPercent;
  }
  return BOARDS.find((b) => b.id === boardId)?.passPercent ?? 35;
}

export function getDisplayBoardName(
  boardId: string,
  stateName: string,
  customBoard: string,
  country = 'India'
): string {
  if (boardId === 'CUSTOM' && customBoard.trim()) {
    return customBoard.trim();
  }
  if (boardId === 'STATE') {
    if (country !== 'India') {
      return `${country} Regional / State Board`;
    }
    return getStateBoardDetails(stateName).boardName;
  }
  return BOARDS.find((b) => b.id === boardId)?.name ?? boardId;
}

export function normalizeScoreToPercent(
  score: number,
  scale: GradingScaleKey,
  maxScore: number
): number {
  if (scale === 'cgpa10') {
    const safeMax = maxScore > 0 ? maxScore : 10;
    if (safeMax === 10) {
      return Math.max(0, Math.min(100, score * 9.5));
    }
    return Math.max(0, Math.min(100, (score / safeMax) * 100));
  }
  if (scale === 'gpa4') {
    const safeMax = maxScore > 0 ? maxScore : 4;
    return Math.max(0, Math.min(100, (score / safeMax) * 100));
  }
  if (scale === 'ib7') {
    const safeMax = maxScore > 0 ? maxScore : 7;
    return Math.max(0, Math.min(100, (score / safeMax) * 100));
  }
  const denom = maxScore > 0 ? maxScore : scale === 'uci20' ? 20 : 100;
  return Math.max(0, Math.min(100, (score / denom) * 100));
}

export function defaultSubjectsFor(standard: string, stream: string): string[] {
  const isCollege = standard.startsWith('Undergraduate');
  const isSenior = standard.startsWith('Class 11') || standard.startsWith('Class 12');
  const isPrimary = ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'].includes(standard);

  if (isCollege) {
    if (stream.includes('AI') || stream.includes('Computer')) {
      return ['Mathematics / Linear Algebra', 'Python & Data Structures', 'Machine Learning', 'Statistics & Probability', 'Database Systems'];
    }
    if (stream.includes('Commerce')) {
      return ['Financial Accounting', 'Microeconomics', 'Business Statistics', 'Corporate Law', 'Marketing'];
    }
    return ['Core Theory I', 'Applied Mathematics', 'Lab / Practicals', 'Academic Writing', 'Elective'];
  }

  if (isPrimary) {
    return ['Mathematics', 'English', 'Hindi / Regional Language', 'EVS (Environmental Studies)'];
  }

  if (isSenior) {
    if (stream.includes('PCM)')) {
      return ['Physics', 'Chemistry', 'Mathematics', 'English Core', 'Computer Science'];
    }
    if (stream.includes('PCB)')) {
      return ['Physics', 'Chemistry', 'Biology', 'English Core', 'Psychology / PE'];
    }
    if (stream.includes('PCMB')) {
      return ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English Core'];
    }
    if (stream.includes('AI') || stream.includes('Computer')) {
      return ['Mathematics', 'Computer Science / AI', 'Physics', 'Chemistry', 'English Core'];
    }
    if (stream.includes('Commerce')) {
      return ['Accountancy', 'Business Studies', 'Economics', 'English Core', 'Mathematics / IP'];
    }
    if (stream.includes('Arts')) {
      return ['History', 'Political Science', 'Economics / Geography', 'English Core', 'Sociology'];
    }
  }

  return ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi / Second Language'];
}

export interface SubjectMark {
  id: string;
  subject: string;
  currentScore: number;
  maxScore: number;
  targetScore: number;
  examDate: string;
  difficulty: number;
}

export interface FocusSessionLog {
  id: string;
  timestamp: string;
  subject: string;
  durationSec: number;
  focusedSec: number;
  drowsyAlerts: number;
  distractionAlerts: number;
  engagementScore: number;
  notes?: string;
}

export interface TeacherCheckResult {
  id: string;
  timestamp: string;
  subject: string;
  chapter: string;
  voiceMode: 'english' | 'hinglish';
  questionsAnswered: number;
  masteryScore: number;
  strengths: string[];
  revisionTips: string[];
  summaryNote: string;
}

export interface ParentVerdictReport {
  generatedAt: string;
  moodTone: 'great' | 'watch' | 'alert';
  headline: string;
  attentivenessSummary: string;
  sleepinessAssessment: string;
  learningCheckSummary: string;
  suggestedParentAction: string;
}

export interface ParentScheduleLineSnapshot {
  order: number;
  subject: string;
  durationMinutes: number;
  breakMinutes: number;
  focusGoal: string;
  status: 'pending' | 'in_progress' | 'paused' | 'completed';
  elapsedSec: number;
  focusedSec: number;
  drowsyAlerts: number;
  distractionAlerts: number;
}

export interface ParentSubjectProgress {
  subject: string;
  currentPct: number;
  projectedPct: number;
  targetPct: number;
  allocatedMinutesPerDay: number;
  status: 'On Track' | 'Needs Focus' | 'Urgent Attention';
}

export interface ParentLiveEvent {
  id: string;
  timestamp: string;
  type:
    | 'study_start'
    | 'drowsy'
    | 'distracted'
    | 'away'
    | 'focused_resumed'
    | 'block_completed'
    | 'break_started'
    | 'activity_switch'
    | 'teacher_check'
    | 'camera_toggle'
    | 'parent_note';
  title: string;
  detail: string;
  severity: 'info' | 'good' | 'warn' | 'alert';
}

export interface ParentEncouragementNote {
  id: string;
  timestamp: string;
  senderLabel: string;
  mode: 'text' | 'audio';
  text: string;
  speakAloud?: boolean;
  audioDataUrl?: string;
  durationSec?: number;
  acknowledgedAt?: string;
}

export interface LiveStudyBeacon {
  state: 'idle' | 'focused' | 'drowsy' | 'distracted' | 'away' | 'break' | 'offline';
  stateReason: string;
  eyeOpennessPct: number;
  lookingAtBook?: boolean;
  bookDetected?: boolean;
  bookFocusPct?: number;
  gazeTarget?: string;
  bookFocusMode?: 'book_desk' | 'screen_hybrid';
  activeSubject: string;
  activeChapter: string;
  scheduleStepLabel: string;
  sessionFocusedSec: number;
  sessionElapsedSec: number;
  drowsyAlerts: number;
  distractionAlerts: number;
  breakRemainingSec: number;
  activeTab?: string;
  activeActivity?: string;
  cameraActive?: boolean;
  cameraShareEnabled?: boolean;
  updatedAt: string;
}

export interface StudyTaskBlock {
  id: string;
  order: number;
  subject: string;
  taskTitle: string;
  startTime: string; // HH:MM 24h
  durationMinutes: number;
  breakMinutes: number;
  priority: 'Urgent Attention' | 'Needs Focus' | 'On Track';
  completed: boolean;
  completedAt?: string;
  source: 'recommended' | 'custom';
}

export interface StudyHeatmapDay {
  date: string; // YYYY-MM-DD local date
  focusedMinutes: number; // Camera focused minutes
  effectiveMinutes: number; // Combined camera + checked schedule blocks + AI teacher Q&A
  sessionsCount: number;
  completedBlocks: number;
  teacherChecksCount: number;
  avgEngagement: number | null;
  intensity: 0 | 1 | 2 | 3 | 4;
  isFuture?: boolean;
}

export interface WeeklyStudySummary {
  weekStartDate: string; // YYYY-MM-DD (Monday)
  weekLabel: string; // e.g. "Nov 23" or "This Wk"
  totalMinutes: number;
  activeDays: number;
  completedBlocks: number;
  sessionsCount: number;
}

export interface StudyConsistencySnapshot {
  generatedAt: string;
  todayKey: string;
  dailyTargetMinutes: number;
  currentStreakDays: number;
  longestStreakDays: number;
  activeWeekStreak: number;
  thisWeekMinutes: number;
  lastWeekMinutes: number;
  thisWeekActiveDays: number;
  activeDays30d: number;
  consistencyPct30d: number;
  totalActiveDays84d: number;
  totalFocusedMinutes84d: number;
  daysTargetMet84d: number;
  days: StudyHeatmapDay[]; // 12 weeks Mon..Sun (84 cells)
  weeklyBars: WeeklyStudySummary[]; // 8 recent weeks
}

export interface StudentProfile {
  id: string;
  loggerName: string;
  studentName: string;
  country?: string;
  state: string;
  areaLocality?: string;
  board: string;
  customBoard: string;
  standard: string;
  stream: string;
  city: string;
  schoolName: string;
  gradingScale: GradingScaleKey;
  dailyHours: number;
  subjects: SubjectMark[];
  focusSessions: FocusSessionLog[];
  shareCode?: string;
  parentSyncEnabled?: boolean;
  teacherChecks?: TeacherCheckResult[];
  latestParentVerdict?: ParentVerdictReport;
  dailyScheduleStartTime?: string;
  dailyScheduleDate?: string;
  dailyScheduleBlocks?: StudyTaskBlock[];
  createdAt: string;
  updatedAt: string;
}

export interface SubjectForecast {
  subject: string;
  currentPct: number;
  targetPct: number;
  projectedPct: number;
  gapPct: number;
  daysLeft: number;
  estimatedDaysToTarget: number;
  allocatedMinutesPerDay: number;
  status: 'On Track' | 'Needs Focus' | 'Urgent Attention';
  studyMethod: string;
}

export interface DailyScheduleBlock {
  order: number;
  subject: string;
  durationMinutes: number;
  breakMinutes: number;
  focusGoal: string;
  status: SubjectForecast['status'];
}

export interface SchoolPerformancePrediction {
  overallCurrentPct: number;
  overallTargetPct: number;
  projectedFinalPct: number;
  passProbability: number;
  distinctionProbability: number;
  avgFocusScore: number | null;
  totalFocusMinutes: number;
  totalDrowsyAlerts: number;
  minDaysLeft: number;
  estimatedWeeksToReadiness: number;
  requiredDailyHours: number;
  availableDailyHours: number;
  feasible: boolean;
  verdictTitle: string;
  verdictDetail: string;
  subjects: SubjectForecast[];
  dailySchedule: DailyScheduleBlock[];
}

export function predictSchoolPerformance(profile: StudentProfile): SchoolPerformancePrediction {
  const passThreshold = getPassThresholdPercent(profile.board, profile.state);
  const sessions = profile.focusSessions;
  const totalFocusMinutes = sessions.reduce((acc, s) => acc + s.focusedSec / 60, 0);
  const totalDrowsyAlerts = sessions.reduce((acc, s) => acc + s.drowsyAlerts, 0);
  const avgFocusScore =
    sessions.length > 0
      ? sessions.reduce((acc, s) => acc + s.engagementScore, 0) / sessions.length
      : null;

  if (profile.subjects.length === 0) {
    return {
      overallCurrentPct: 0,
      overallTargetPct: 0,
      projectedFinalPct: 0,
      passProbability: 0,
      distinctionProbability: 0,
      avgFocusScore,
      totalFocusMinutes,
      totalDrowsyAlerts,
      minDaysLeft: 0,
      estimatedWeeksToReadiness: 0,
      requiredDailyHours: 0,
      availableDailyHours: profile.dailyHours,
      feasible: true,
      verdictTitle: 'Add subjects to unlock exam performance prediction',
      verdictDetail:
        'Enter your current marks and target scores per subject to view projected board results, readiness timeline, and a daily study schedule.',
      subjects: [],
      dailySchedule: [],
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const focusBonusFactor =
    avgFocusScore !== null ? (avgFocusScore - 65) / 35 : (profile.dailyHours - 2.5) / 5;

  const rawRows = profile.subjects.map((subj) => {
    const currentPct = normalizeScoreToPercent(subj.currentScore, profile.gradingScale, subj.maxScore);
    const targetPct = normalizeScoreToPercent(subj.targetScore, profile.gradingScale, subj.maxScore);
    const examDt = new Date(subj.examDate);
    examDt.setHours(0, 0, 0, 0);
    const daysLeft = Math.max(
      1,
      Number.isFinite(examDt.getTime())
        ? Math.ceil((examDt.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
        : 45
    );
    const gapPct = Math.max(0, targetPct - currentPct);
    const urgencyWeight =
      (gapPct * 1.4 + subj.difficulty * 6 + Math.max(0, passThreshold - currentPct) * 2) /
      Math.sqrt(daysLeft);

    return { subj, currentPct, targetPct, daysLeft, gapPct, urgencyWeight };
  });

  const totalWeight = rawRows.reduce((acc, r) => acc + Math.max(1, r.urgencyWeight), 0);
  const totalBudgetMinutes = Math.max(30, profile.dailyHours * 60);

  let totalNeededHoursPerDay = 0;

  const subjects: SubjectForecast[] = rawRows.map((row) => {
    const share = Math.max(1, row.urgencyWeight) / totalWeight;
    const allocatedMinutesPerDay = Math.round(totalBudgetMinutes * share);

    const studyHoursAvailableForSubject = (allocatedMinutesPerDay / 60) * Math.min(row.daysLeft, 90);
    const difficultyDrag = 0.75 + (5 - row.subj.difficulty) * 0.08;
    const rawGain =
      Math.min(row.gapPct + 6, studyHoursAvailableForSubject * 0.48 * difficultyDrag) +
      focusBonusFactor * 4.5;
    const boundedGain = Math.max(-8, Math.min(30, rawGain));
    const projectedPct = Math.max(0, Math.min(100, Number((row.currentPct + boundedGain).toFixed(1))));

    const neededTotalHours = (row.gapPct * (1 + row.subj.difficulty * 0.15)) / 0.55;
    totalNeededHoursPerDay += neededTotalHours / Math.max(7, row.daysLeft);

    const dailySubjectHours = Math.max(0.25, allocatedMinutesPerDay / 60);
    const estimatedDaysToTarget =
      row.gapPct <= 1 ? 3 : Math.min(180, Math.max(5, Math.ceil(neededTotalHours / dailySubjectHours)));

    let status: SubjectForecast['status'] = 'On Track';
    if (row.currentPct < passThreshold || projectedPct < passThreshold + 5) {
      status = 'Urgent Attention';
    } else if (row.targetPct - projectedPct > 8) {
      status = 'Needs Focus';
    }

    let studyMethod = 'Active recall + timed past-paper questions';
    if (row.currentPct < passThreshold) {
      studyMethod = 'Core textbook concepts + solved examples daily';
    } else if (row.subj.difficulty >= 4) {
      studyMethod = '40-min deep focus blocks: mistake log + problem drills';
    } else if (row.daysLeft <= 14) {
      studyMethod = 'Full-syllabus mock tests + formula revision flashcards';
    }

    return {
      subject: row.subj.subject,
      currentPct: Number(row.currentPct.toFixed(1)),
      targetPct: Number(row.targetPct.toFixed(1)),
      projectedPct,
      gapPct: Number(row.gapPct.toFixed(1)),
      daysLeft: row.daysLeft,
      estimatedDaysToTarget,
      allocatedMinutesPerDay,
      status,
      studyMethod,
    };
  });

  const sortedSubjects = [...subjects].sort((a, b) => a.projectedPct - b.projectedPct);
  const overallCurrentPct = Number(
    (sortedSubjects.reduce((a, s) => a + s.currentPct, 0) / sortedSubjects.length).toFixed(1)
  );
  const overallTargetPct = Number(
    (sortedSubjects.reduce((a, s) => a + s.targetPct, 0) / sortedSubjects.length).toFixed(1)
  );
  const projectedFinalPct = Number(
    (sortedSubjects.reduce((a, s) => a + s.projectedPct, 0) / sortedSubjects.length).toFixed(1)
  );

  const minDaysLeft = Math.min(...sortedSubjects.map((s) => s.daysLeft));
  const maxDaysNeeded = Math.max(...sortedSubjects.map((s) => s.estimatedDaysToTarget));
  const estimatedWeeksToReadiness = Number((maxDaysNeeded / 7).toFixed(1));

  const passMargin = (projectedFinalPct - passThreshold) / 7;
  const passProbability = Math.round(
    Math.max(5, Math.min(99, (1 / (1 + Math.exp(-passMargin))) * 100))
  );
  const distMargin = (projectedFinalPct - 75) / 6;
  const distinctionProbability = Math.round(
    Math.max(2, Math.min(98, (1 / (1 + Math.exp(-distMargin))) * 100))
  );

  const requiredDailyHours = Number(Math.max(1.0, Math.min(12.0, totalNeededHoursPerDay)).toFixed(1));
  const feasible = requiredDailyHours <= profile.dailyHours + 0.5;

  const dailySchedule: DailyScheduleBlock[] = sortedSubjects.map((s, idx) => ({
    order: idx + 1,
    subject: s.subject,
    durationMinutes: Math.max(20, Math.min(90, s.allocatedMinutesPerDay)),
    breakMinutes: idx < sortedSubjects.length - 1 ? 10 : 0,
    focusGoal: s.studyMethod,
    status: s.status,
  }));

  let verdictTitle = 'On Track for Target Performance';
  let verdictDetail = `Your current average of ${overallCurrentPct}% can reach a projected ${projectedFinalPct}% in approximately ${estimatedWeeksToReadiness} weeks at ${profile.dailyHours}h/day of focused study.`;

  if (projectedFinalPct < passThreshold + 5) {
    verdictTitle = 'High Academic Risk — Structured Revision Recommended';
    verdictDetail = `Projected score (${projectedFinalPct}%) is close to or below your board pass mark (${passThreshold}%). Approximately ${estimatedWeeksToReadiness} weeks at ${requiredDailyHours}h/day with focus on priority subjects is recommended.`;
  } else if (!feasible) {
    verdictTitle = 'Ambitious Target — Increase Daily Hours or Focus Consistency';
    verdictDetail = `Reaching your ${overallTargetPct}% target requires about ${requiredDailyHours}h/day (~${estimatedWeeksToReadiness} weeks), compared to your current ${profile.dailyHours}h/day budget.`;
  }

  return {
    overallCurrentPct,
    overallTargetPct,
    projectedFinalPct,
    passProbability,
    distinctionProbability,
    avgFocusScore: avgFocusScore !== null ? Number(avgFocusScore.toFixed(1)) : null,
    totalFocusMinutes: Number(totalFocusMinutes.toFixed(0)),
    totalDrowsyAlerts,
    minDaysLeft,
    estimatedWeeksToReadiness,
    requiredDailyHours,
    availableDailyHours: profile.dailyHours,
    feasible,
    verdictTitle,
    verdictDetail,
    subjects: sortedSubjects,
    dailySchedule,
  };
}

export function addMinutesToTimeString(timeHHMM: string, deltaMinutes: number): string {
  const [hRaw, mRaw] = timeHHMM.split(':').map((n) => parseInt(n, 10));
  const h = Number.isFinite(hRaw) ? hRaw : 16;
  const m = Number.isFinite(mRaw) ? mRaw : 30;
  const total = ((h * 60 + m + deltaMinutes) % (24 * 60) + 24 * 60) % (24 * 60);
  const nextH = Math.floor(total / 60);
  const nextM = total % 60;
  return `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;
}

export function formatTime12h(timeHHMM: string): string {
  const [hRaw, mRaw] = timeHHMM.split(':').map((n) => parseInt(n, 10));
  if (!Number.isFinite(hRaw) || !Number.isFinite(mRaw)) return timeHHMM;
  const period = hRaw >= 12 ? 'PM' : 'AM';
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${String(mRaw).padStart(2, '0')} ${period}`;
}

export function reflowScheduleTimeBlocks(
  blocks: StudyTaskBlock[],
  dayStartTime = '16:30'
): StudyTaskBlock[] {
  let cursor = dayStartTime;
  return blocks.map((blk, idx) => {
    const startTime = cursor;
    cursor = addMinutesToTimeString(startTime, blk.durationMinutes + (blk.breakMinutes || 0));
    return {
      ...blk,
      order: idx + 1,
      startTime,
    };
  });
}

export function buildInitialStudyTaskBlocks(
  profile: StudentProfile,
  dayStartTime = profile.dailyScheduleStartTime || '16:30'
): StudyTaskBlock[] {
  const plan = predictSchoolPerformance(profile).dailySchedule;
  if (plan.length === 0) {
    return [
      {
        id: `blk_${Date.now()}_1`,
        order: 1,
        subject: 'General Self-Study',
        taskTitle: 'Active textbook reading & solved examples',
        startTime: dayStartTime,
        durationMinutes: 40,
        breakMinutes: 10,
        priority: 'Needs Focus',
        completed: false,
        source: 'recommended',
      },
    ];
  }
  const raw: StudyTaskBlock[] = plan.map((blk, idx) => ({
    id: `blk_${profile.id}_${blk.order}_${idx}`,
    order: blk.order,
    subject: blk.subject,
    taskTitle: blk.focusGoal,
    startTime: dayStartTime,
    durationMinutes: blk.durationMinutes,
    breakMinutes: blk.breakMinutes,
    priority: blk.status,
    completed: false,
    source: 'recommended',
  }));
  return reflowScheduleTimeBlocks(raw, dayStartTime);
}

export function toLocalDateKey(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addLocalDays(base: Date, deltaDays: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return copy;
}

function isoTimestampToLocalKey(iso: string | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalDateKey(parsed);
}

export function buildStudyConsistencySnapshot(input: {
  dailyHours?: number;
  focusSessions?: FocusSessionLog[];
  teacherChecks?: TeacherCheckResult[];
  scheduleBlocks?: StudyTaskBlock[];
  scheduleLines?: ParentScheduleLineSnapshot[];
  liveBeacon?: Partial<LiveStudyBeacon>;
  now?: Date;
}): StudyConsistencySnapshot {
  const nowDate = input.now ? new Date(input.now) : new Date();
  const todayLocal = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const todayKey = toLocalDateKey(todayLocal);
  const dailyTargetMinutes = Math.max(30, Math.round((input.dailyHours || 2) * 60));

  interface AccumDay {
    cameraSeconds: number;
    sessionsCount: number;
    engagementSum: number;
    completedBlocks: number;
    completedBlockMinutes: number;
    teacherChecksCount: number;
  }

  const byDate = new Map<string, AccumDay>();
  const ensureDay = (key: string): AccumDay => {
    let cur = byDate.get(key);
    if (!cur) {
      cur = {
        cameraSeconds: 0,
        sessionsCount: 0,
        engagementSum: 0,
        completedBlocks: 0,
        completedBlockMinutes: 0,
        teacherChecksCount: 0,
      };
      byDate.set(key, cur);
    }
    return cur;
  };

  for (const ses of input.focusSessions || []) {
    const key = isoTimestampToLocalKey(ses.timestamp);
    if (!key) continue;
    const acc = ensureDay(key);
    acc.cameraSeconds += Math.max(0, ses.focusedSec || 0);
    acc.sessionsCount += 1;
    acc.engagementSum += Math.max(0, Math.min(100, ses.engagementScore || 0));
  }

  for (const chk of input.teacherChecks || []) {
    const key = isoTimestampToLocalKey(chk.timestamp);
    if (!key) continue;
    const acc = ensureDay(key);
    acc.teacherChecksCount += 1;
  }

  const blocks = input.scheduleBlocks || [];
  if (blocks.length > 0) {
    for (const blk of blocks) {
      if (!blk.completed) continue;
      const key = isoTimestampToLocalKey(blk.completedAt) || todayKey;
      const acc = ensureDay(key);
      acc.completedBlocks += 1;
      acc.completedBlockMinutes += Math.max(5, blk.durationMinutes || 0);
    }
  } else if (input.scheduleLines && input.scheduleLines.length > 0) {
    const completedToday = input.scheduleLines.filter((l) => l.status === 'completed');
    if (completedToday.length > 0) {
      const acc = ensureDay(todayKey);
      acc.completedBlocks += completedToday.length;
      acc.completedBlockMinutes += completedToday.reduce(
        (sum, l) => sum + Math.max(5, l.durationMinutes || 0),
        0
      );
    }
  }

  // Add active live Focus Camera session progress for today before it is stopped & saved
  if (input.liveBeacon?.cameraActive && (input.liveBeacon.sessionFocusedSec || 0) > 30) {
    const acc = ensureDay(todayKey);
    acc.cameraSeconds += input.liveBeacon.sessionFocusedSec || 0;
  }

  const computeDayEntry = (dateKey: string, isFuture = false): StudyHeatmapDay => {
    if (isFuture) {
      return {
        date: dateKey,
        focusedMinutes: 0,
        effectiveMinutes: 0,
        sessionsCount: 0,
        completedBlocks: 0,
        teacherChecksCount: 0,
        avgEngagement: null,
        intensity: 0,
        isFuture: true,
      };
    }
    const acc = byDate.get(dateKey);
    if (!acc) {
      return {
        date: dateKey,
        focusedMinutes: 0,
        effectiveMinutes: 0,
        sessionsCount: 0,
        completedBlocks: 0,
        teacherChecksCount: 0,
        avgEngagement: null,
        intensity: 0,
      };
    }

    const focusedMinutes = Math.round(acc.cameraSeconds / 60);
    const blockCredit =
      focusedMinutes === 0
        ? acc.completedBlockMinutes
        : Math.round(acc.completedBlockMinutes * 0.25);
    const qaCredit = acc.teacherChecksCount * 15;
    const effectiveMinutes = Math.round(focusedMinutes + blockCredit + qaCredit);
    const avgEngagement =
      acc.sessionsCount > 0 ? Math.round(acc.engagementSum / acc.sessionsCount) : null;

    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (
      effectiveMinutes > 0 ||
      acc.sessionsCount > 0 ||
      acc.completedBlocks > 0 ||
      acc.teacherChecksCount > 0
    ) {
      if (effectiveMinutes >= 120) intensity = 4;
      else if (effectiveMinutes >= 60) intensity = 3;
      else if (effectiveMinutes >= 25) intensity = 2;
      else intensity = 1;
    }

    return {
      date: dateKey,
      focusedMinutes,
      effectiveMinutes,
      sessionsCount: acc.sessionsCount,
      completedBlocks: acc.completedBlocks,
      teacherChecksCount: acc.teacherChecksCount,
      avgEngagement,
      intensity,
    };
  };

  // Align 12-week grid Monday -> Sunday ending on current week's Sunday
  const jsDay = todayLocal.getDay(); // 0=Sun..6=Sat
  const offsetFromMonday = jsDay === 0 ? 6 : jsDay - 1;
  const currentWeekMonday = addLocalDays(todayLocal, -offsetFromMonday);
  const gridStartMonday = addLocalDays(currentWeekMonday, -11 * 7);

  const days: StudyHeatmapDay[] = [];
  for (let i = 0; i < 84; i++) {
    const cellDate = addLocalDays(gridStartMonday, i);
    const key = toLocalDateKey(cellDate);
    const isFuture = cellDate.getTime() > todayLocal.getTime();
    days.push(computeDayEntry(key, isFuture));
  }

  // Determine active status across all logged dates up to today
  const isActiveDate = (key: string): boolean => computeDayEntry(key, false).intensity > 0;

  let currentStreakDays = 0;
  let cursor = isActiveDate(todayKey)
    ? todayLocal
    : isActiveDate(toLocalDateKey(addLocalDays(todayLocal, -1)))
    ? addLocalDays(todayLocal, -1)
    : null;

  if (cursor) {
    let guard = 0;
    while (guard < 365 && isActiveDate(toLocalDateKey(cursor))) {
      currentStreakDays += 1;
      cursor = addLocalDays(cursor, -1);
      guard += 1;
    }
  }

  let longestStreakDays = 0;
  let running = 0;
  for (let back = 180; back >= 0; back--) {
    const key = toLocalDateKey(addLocalDays(todayLocal, -back));
    if (isActiveDate(key)) {
      running += 1;
      if (running > longestStreakDays) longestStreakDays = running;
    } else {
      running = 0;
    }
  }

  let activeDays30d = 0;
  for (let back = 0; back < 30; back++) {
    if (isActiveDate(toLocalDateKey(addLocalDays(todayLocal, -back)))) {
      activeDays30d += 1;
    }
  }
  const consistencyPct30d = Math.round((activeDays30d / 30) * 100);

  // Build 8 weekly summary bars (Monday -> Sunday)
  const weeklyBars: WeeklyStudySummary[] = [];
  for (let wIdx = 7; wIdx >= 0; wIdx--) {
    const weekMon = addLocalDays(currentWeekMonday, -wIdx * 7);
    const weekStartKey = toLocalDateKey(weekMon);
    let totalMinutes = 0;
    let activeDays = 0;
    let completedBlocks = 0;
    let sessionsCount = 0;

    for (let d = 0; d < 7; d++) {
      const dayDt = addLocalDays(weekMon, d);
      if (dayDt.getTime() > todayLocal.getTime()) continue;
      const entry = computeDayEntry(toLocalDateKey(dayDt), false);
      totalMinutes += entry.effectiveMinutes;
      if (entry.intensity > 0) activeDays += 1;
      completedBlocks += entry.completedBlocks;
      sessionsCount += entry.sessionsCount;
    }

    const weekLabel =
      wIdx === 0
        ? 'This Wk'
        : weekMon.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

    weeklyBars.push({
      weekStartDate: weekStartKey,
      weekLabel,
      totalMinutes,
      activeDays,
      completedBlocks,
      sessionsCount,
    });
  }

  // Consecutive weeks meeting >= 3 active study days (current week won't break prior week streak mid-week)
  let activeWeekStreak = 0;
  const lastWeekIdx = weeklyBars.length - 1;
  if (lastWeekIdx >= 0) {
    const startWeekIdx = weeklyBars[lastWeekIdx].activeDays >= 3 ? lastWeekIdx : lastWeekIdx - 1;
    for (let i = startWeekIdx; i >= 0; i--) {
      if (weeklyBars[i].activeDays >= 3) {
        activeWeekStreak += 1;
      } else {
        break;
      }
    }
  }

  const thisWeek = weeklyBars[weeklyBars.length - 1];
  const lastWeek = weeklyBars[weeklyBars.length - 2];

  const pastDaysInGrid = days.filter((d) => !d.isFuture);
  const totalActiveDays84d = pastDaysInGrid.filter((d) => d.intensity > 0).length;
  const totalFocusedMinutes84d = pastDaysInGrid.reduce((acc, d) => acc + d.effectiveMinutes, 0);
  const daysTargetMet84d = pastDaysInGrid.filter(
    (d) => d.effectiveMinutes >= dailyTargetMinutes
  ).length;

  return {
    generatedAt: nowDate.toISOString(),
    todayKey,
    dailyTargetMinutes,
    currentStreakDays,
    longestStreakDays,
    activeWeekStreak,
    thisWeekMinutes: thisWeek ? thisWeek.totalMinutes : 0,
    lastWeekMinutes: lastWeek ? lastWeek.totalMinutes : 0,
    thisWeekActiveDays: thisWeek ? thisWeek.activeDays : 0,
    activeDays30d,
    consistencyPct30d,
    totalActiveDays84d,
    totalFocusedMinutes84d,
    daysTargetMet84d,
    days,
    weeklyBars,
  };
}

export interface SubjectMasteryBreakdownItem {
  subject: string;
  compositeMasteryPct: number;
  currentPct: number;
  projectedPct: number;
  targetPct: number;
  gapPct: number;
  daysLeft: number;
  difficulty: number;
  allocatedMinutesPerDay: number;
  status: SubjectForecast['status'];
  studyMethod: string;
  focusMinutes: number;
  sessionsCount: number;
  focusEngagementAvg: number | null;
  teacherMasteryAvg: number | null;
  teacherChecksCount: number;
  chaptersChecked: string[];
  latestStrengths: string[];
  latestRevisionTips: string[];
  completedBlocks: number;
  totalBlocks: number;
}

function subjectNamesMatch(a: string, b: string): boolean {
  const ca = a.trim().toLowerCase();
  const cb = b.trim().toLowerCase();
  if (!ca || !cb) return false;
  return ca === cb || ca.includes(cb) || cb.includes(ca);
}

export function buildSubjectMasteryBreakdown(
  profile: StudentProfile,
  scheduleBlocks: StudyTaskBlock[] = []
): SubjectMasteryBreakdownItem[] {
  const prediction = predictSchoolPerformance(profile);
  const sessions = profile.focusSessions || [];
  const checks = profile.teacherChecks || [];

  return prediction.subjects.map((sf) => {
    const rawMark = profile.subjects.find((m) => subjectNamesMatch(m.subject, sf.subject));
    const subjSessions = sessions.filter((s) => subjectNamesMatch(s.subject, sf.subject));
    const subjChecks = checks.filter((c) => subjectNamesMatch(c.subject, sf.subject));
    const subjBlocks = scheduleBlocks.filter((b) => subjectNamesMatch(b.subject, sf.subject));

    const focusMinutes = Math.round(
      subjSessions.reduce((sum, s) => sum + Math.max(0, s.focusedSec || 0), 0) / 60
    );
    const sessionsCount = subjSessions.length;
    const focusEngagementAvg =
      sessionsCount > 0
        ? Math.round(
            subjSessions.reduce((sum, s) => sum + Math.max(0, Math.min(100, s.engagementScore)), 0) /
              sessionsCount
          )
        : null;

    const teacherChecksCount = subjChecks.length;
    const teacherMasteryAvg =
      teacherChecksCount > 0
        ? Math.round(
            subjChecks.reduce((sum, c) => sum + Math.max(0, Math.min(100, c.masteryScore)), 0) /
              teacherChecksCount
          )
        : null;

    const chaptersChecked = Array.from(
      new Set(subjChecks.map((c) => c.chapter).filter(Boolean))
    ).slice(0, 4);

    const latestCheck = subjChecks[0];
    const completedBlocks = subjBlocks.filter((b) => b.completed).length;
    const totalBlocks = subjBlocks.length;

    // Weighted composite mastery index combining exam score, Q&A mastery, and study focus
    let weightedSum = sf.currentPct * 0.6;
    let totalWeight = 0.6;
    if (teacherMasteryAvg !== null) {
      weightedSum += teacherMasteryAvg * 0.25;
      totalWeight += 0.25;
    }
    if (focusEngagementAvg !== null) {
      weightedSum += focusEngagementAvg * 0.15;
      totalWeight += 0.15;
    } else if (totalBlocks > 0) {
      const blockRatePct = Math.round((completedBlocks / totalBlocks) * 100);
      weightedSum += blockRatePct * 0.1;
      totalWeight += 0.1;
    }
    const compositeMasteryPct = Math.round(
      Math.max(0, Math.min(100, totalWeight > 0 ? weightedSum / totalWeight : sf.currentPct))
    );

    return {
      subject: sf.subject,
      compositeMasteryPct,
      currentPct: sf.currentPct,
      projectedPct: sf.projectedPct,
      targetPct: sf.targetPct,
      gapPct: sf.gapPct,
      daysLeft: sf.daysLeft,
      difficulty: rawMark?.difficulty ?? 3,
      allocatedMinutesPerDay: sf.allocatedMinutesPerDay,
      status: sf.status,
      studyMethod: sf.studyMethod,
      focusMinutes,
      sessionsCount,
      focusEngagementAvg,
      teacherMasteryAvg,
      teacherChecksCount,
      chaptersChecked,
      latestStrengths: latestCheck?.strengths || [],
      latestRevisionTips: latestCheck?.revisionTips || [],
      completedBlocks,
      totalBlocks,
    };
  });
}


