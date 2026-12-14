import {
  FocusSessionLog,
  GradingScaleKey,
  StudentProfile,
  SubjectMark,
  defaultSubjectsFor,
} from './boards';

const STORAGE_KEY = 'spa_student_profiles_v1';
const ACTIVE_ID_KEY = 'spa_active_student_id_v1';

export function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  }
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function futureDateISO(daysAhead: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  return dt.toISOString().slice(0, 10);
}

export function createSampleStudentProfile(): StudentProfile {
  const now = new Date().toISOString();
  const subjects: SubjectMark[] = [
    {
      id: 'sub_math',
      subject: 'Mathematics',
      currentScore: 62,
      maxScore: 100,
      targetScore: 85,
      examDate: futureDateISO(38),
      difficulty: 4,
    },
    {
      id: 'sub_sci',
      subject: 'Science',
      currentScore: 71,
      maxScore: 100,
      targetScore: 88,
      examDate: futureDateISO(42),
      difficulty: 3,
    },
    {
      id: 'sub_sst',
      subject: 'Social Science',
      currentScore: 74,
      maxScore: 100,
      targetScore: 85,
      examDate: futureDateISO(45),
      difficulty: 2,
    },
    {
      id: 'sub_eng',
      subject: 'English',
      currentScore: 79,
      maxScore: 100,
      targetScore: 90,
      examDate: futureDateISO(34),
      difficulty: 2,
    },
    {
      id: 'sub_hin',
      subject: 'Hindi / Second Language',
      currentScore: 76,
      maxScore: 100,
      targetScore: 86,
      examDate: futureDateISO(49),
      difficulty: 2,
    },
  ];

  const daysAgoIso = (days: number, hourOffset = 0) =>
    new Date(Date.now() - days * 86400000 - hourOffset * 3600000).toISOString();

  const focusSessions: FocusSessionLog[] = [
    {
      id: 'ses_1',
      timestamp: daysAgoIso(1, 2),
      subject: 'Mathematics',
      durationSec: 2700,
      focusedSec: 2420,
      drowsyAlerts: 1,
      distractionAlerts: 1,
      engagementScore: 88,
      notes: 'Sample logged session (Quadratic Equations)',
    },
    {
      id: 'ses_2',
      timestamp: daysAgoIso(2, 1),
      subject: 'Science',
      durationSec: 3600,
      focusedSec: 3280,
      drowsyAlerts: 0,
      distractionAlerts: 1,
      engagementScore: 91,
      notes: 'Sample logged session (Light & Reflection)',
    },
    {
      id: 'ses_3',
      timestamp: daysAgoIso(3, 3),
      subject: 'Mathematics',
      durationSec: 2400,
      focusedSec: 2050,
      drowsyAlerts: 1,
      distractionAlerts: 2,
      engagementScore: 82,
      notes: 'Sample logged session (Arithmetic Progressions)',
    },
    {
      id: 'ses_4',
      timestamp: daysAgoIso(4, 2),
      subject: 'Social Science',
      durationSec: 1800,
      focusedSec: 1560,
      drowsyAlerts: 0,
      distractionAlerts: 1,
      engagementScore: 85,
      notes: 'Sample logged session (Nationalism in India)',
    },
    {
      id: 'ses_5',
      timestamp: daysAgoIso(6, 1),
      subject: 'English',
      durationSec: 3000,
      focusedSec: 2760,
      drowsyAlerts: 0,
      distractionAlerts: 0,
      engagementScore: 93,
      notes: 'Sample logged session (Comprehension & Grammar)',
    },
    {
      id: 'ses_6',
      timestamp: daysAgoIso(8, 2),
      subject: 'Mathematics',
      durationSec: 4500,
      focusedSec: 4080,
      drowsyAlerts: 1,
      distractionAlerts: 1,
      engagementScore: 89,
      notes: 'Sample logged session (Triangles Proof Drill)',
    },
    {
      id: 'ses_7',
      timestamp: daysAgoIso(9, 2),
      subject: 'Science',
      durationSec: 2700,
      focusedSec: 2400,
      drowsyAlerts: 0,
      distractionAlerts: 1,
      engagementScore: 87,
      notes: 'Sample logged session (Carbon Compounds)',
    },
    {
      id: 'ses_8',
      timestamp: daysAgoIso(11, 3),
      subject: 'Hindi / Second Language',
      durationSec: 1800,
      focusedSec: 1490,
      drowsyAlerts: 1,
      distractionAlerts: 2,
      engagementScore: 80,
      notes: 'Sample logged session (Grammar Practice)',
    },
    {
      id: 'ses_9',
      timestamp: daysAgoIso(13, 2),
      subject: 'Mathematics',
      durationSec: 3900,
      focusedSec: 3520,
      drowsyAlerts: 0,
      distractionAlerts: 1,
      engagementScore: 90,
      notes: 'Sample logged session (Trigonometry)',
    },
  ];

  return {
    id: 'student_demo_cbse',
    loggerName: 'Rajesh Sharma (Parent)',
    studentName: 'Aarav Sharma (Sample Student)',
    country: 'India',
    state: 'Maharashtra',
    areaLocality: 'Kothrud',
    board: 'CBSE',
    customBoard: '',
    standard: 'Class 10 (Board)',
    stream: 'General / All Core Subjects',
    city: 'Pune',
    schoolName: 'Delhi Public School Pune',
    gradingScale: 'percentage',
    dailyHours: 3.5,
    subjects,
    focusSessions,
    shareCode: 'AARAV6',
    parentSyncEnabled: true,
    teacherChecks: [
      {
        id: 'tc_demo_1',
        timestamp: new Date(Date.now() - 43200000).toISOString(),
        subject: 'Mathematics',
        chapter: 'Quadratic Equations',
        voiceMode: 'english',
        questionsAnswered: 4,
        masteryScore: 86,
        strengths: ['Factorization by splitting middle term', 'Discriminant sign check'],
        revisionTips: ['Practice 3 word problems on speed & distance'],
        summaryNote: 'Answered 3 of 4 conceptual questions accurately with minor hint on nature of roots.',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadProfiles(): StudentProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((p: StudentProfile) => ({
      ...p,
      shareCode: p.shareCode || generateShareCode(),
      parentSyncEnabled: p.parentSyncEnabled ?? true,
      teacherChecks: Array.isArray(p.teacherChecks) ? p.teacherChecks : [],
    }));
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: StudentProfile[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getActiveProfileId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function setActiveProfileId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_ID_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_ID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function buildNewProfile(params: {
  loggerName: string;
  studentName: string;
  country?: string;
  state: string;
  areaLocality?: string;
  board: string;
  customBoard?: string;
  standard: string;
  stream: string;
  city?: string;
  schoolName?: string;
  gradingScale: GradingScaleKey;
  dailyHours: number;
  initialSubjects?: Array<{
    subject: string;
    currentScore: number;
    maxScore: number;
    targetScore: number;
    examDate: string;
    difficulty: number;
  }>;
}): StudentProfile {
  const now = new Date().toISOString();
  const id = `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const defaultMax =
    params.gradingScale === 'cgpa10'
      ? 10
      : params.gradingScale === 'gpa4'
      ? 4
      : params.gradingScale === 'ib7'
      ? 7
      : params.gradingScale === 'uci20'
      ? 20
      : 100;

  const subjects: SubjectMark[] =
    params.initialSubjects && params.initialSubjects.length > 0
      ? params.initialSubjects.map((s, idx) => ({
          id: `sub_${Date.now()}_${idx}`,
          ...s,
        }))
      : defaultSubjectsFor(params.standard, params.stream).map((subj, idx) => ({
          id: `sub_${Date.now()}_${idx}`,
          subject: subj,
          currentScore: Number((defaultMax * 0.65).toFixed(1)),
          maxScore: defaultMax,
          targetScore: Number((defaultMax * 0.85).toFixed(1)),
          examDate: futureDateISO(45),
          difficulty: 3,
        }));

  return {
    id,
    loggerName: params.loggerName.trim() || 'Self / Parent',
    studentName: params.studentName.trim(),
    country: params.country || 'India',
    state: params.state,
    areaLocality: params.areaLocality?.trim() || '',
    board: params.board,
    customBoard: params.customBoard?.trim() || '',
    standard: params.standard,
    stream: params.stream,
    city: params.city?.trim() || '',
    schoolName: params.schoolName?.trim() || '',
    gradingScale: params.gradingScale,
    dailyHours: params.dailyHours,
    subjects,
    focusSessions: [],
    shareCode: generateShareCode(),
    parentSyncEnabled: true,
    teacherChecks: [],
    createdAt: now,
    updatedAt: now,
  };
}
