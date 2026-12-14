import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  Library,
  ListTodo,
  MessageSquareHeart,
  MessageSquareText,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  TrendingUp,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import {
  BOARDS,
  FocusSessionLog,
  GLOBAL_COUNTRIES_AND_REGIONS,
  GRADING_SCALES,
  GradingScaleKey,
  INDIAN_STATES_AND_BOARDS,
  LiveStudyBeacon,
  ParentEncouragementNote,
  ParentLiveEvent,
  ParentScheduleLineSnapshot,
  STANDARDS,
  STREAMS,
  StudentProfile,
  StudyTaskBlock,
  SubjectMark,
  TeacherCheckResult,
  addMinutesToTimeString,
  buildInitialStudyTaskBlocks,
  buildStudyConsistencySnapshot,
  buildSubjectMasteryBreakdown,
  defaultSubjectsFor,
  formatTime12h,
  getDisplayBoardName,
  getPassThresholdPercent,
  getStateBoardDetails,
  normalizeScoreToPercent,
  predictSchoolPerformance,
} from '../lib/boards';
import {
  LiveFramePayload,
  ParentSyncSocket,
  SocketConnectionStatus,
  buildParentSyncPayload,
  generateQuickPairingPin,
  postLiveFrame,
  publishParentSync,
  revokeParentShareCode,
} from '../lib/parentSync';
import { generateShareCode } from '../lib/studentStorage';
import { speakWithSweetVoice } from '../lib/sweetVoice';
import { VerticalBarChart } from './Charts';
import { DoubtSolverPanel } from './DoubtSolverPanel';
import { FocusCameraPanel } from './FocusCameraPanel';
import { HumanTeacherPanel } from './HumanTeacherPanel';
import { StandardBooksDirectory } from './StandardBooksDirectory';
import { StandardBookEntry } from '../lib/standardBooksCatalog';
import { StudyConsistencyHeatmap } from './StudyConsistencyHeatmap';
import { StudyScheduleBuilder } from './StudyScheduleBuilder';
import { SubjectMasteryBreakdownChart } from './SubjectMasteryBreakdownChart';

type BoardSubTab = 'predict' | 'schedule' | 'books' | 'doubt' | 'teacher' | 'camera' | 'marks';

interface BoardWorkspaceProps {
  profile: StudentProfile;
  requestedSubTab?: {
    tab: BoardSubTab;
    ts: number;
    autoStartCamera?: boolean;
  } | null;
  onUpdateProfile: (updated: StudentProfile) => void;
  onRequestNewStudent: () => void;
}

function defaultExamDateISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 45);
  return d.toISOString().slice(0, 10);
}

const TAB_ACTIVITY_MAP: Record<BoardSubTab, string> = {
  predict: 'Reviewing Exam Plan & Daily Study Schedule',
  schedule: 'Building & Checking Off Daily Study Time Blocks',
  books: 'Browsing Standard-Wise Textbook & Reference List (Class 1–12+)',
  doubt: 'Reading Books & Solving Doubts with AI Agent',
  teacher: 'Studying 1-on-1 with AI Human Teacher',
  camera: 'Focused Study Session with Live Camera',
  marks: 'Updating Board & Subject Marks',
};

function playGentleNoteChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.09;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore AudioContext restriction errors
  }
}

export const BoardWorkspace: React.FC<BoardWorkspaceProps> = ({
  profile,
  requestedSubTab,
  onUpdateProfile,
  onRequestNewStudent,
}) => {
  const [subTab, setSubTab] = useState<BoardSubTab>('predict');
  const [teacherSubject, setTeacherSubject] = useState<string | undefined>(undefined);
  const [teacherChapterId, setTeacherChapterId] = useState<string | undefined>(undefined);
  const [doubtPromptDraft, setDoubtPromptDraft] = useState<{ text: string; ts: number } | null>(
    null
  );
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [quickPinState, setQuickPinState] = useState<{
    pin: string;
    expiresAtMs: number;
    loading?: boolean;
  } | null>(null);
  const [liveBeacon, setLiveBeacon] = useState<Partial<LiveStudyBeacon>>({
    state: 'idle',
    stateReason: 'Signed into Study Desk.',
  });
  const [liveScheduleLines, setLiveScheduleLines] = useState<ParentScheduleLineSnapshot[] | undefined>(
    undefined
  );
  const [liveEvents, setLiveEvents] = useState<ParentLiveEvent[]>([]);
  const [focusTargetBlock, setFocusTargetBlock] = useState<{
    id: string;
    subject: string;
    order: number;
    ts: number;
  } | null>(null);
  const [cameraAutoStartTs, setCameraAutoStartTs] = useState<number>(0);
  const [cameraRequestAlert, setCameraRequestAlert] = useState<{
    from: string;
    requestedAt: string;
  } | null>(null);
  const [socketStatus, setSocketStatus] = useState<SocketConnectionStatus>('disconnected');
  const [connectedParents, setConnectedParents] = useState<number>(0);
  const [encouragementNotes, setEncouragementNotes] = useState<ParentEncouragementNote[]>([]);
  const [activeBannerNoteId, setActiveBannerNoteId] = useState<string | null>(null);
  const [showNotesDrawer, setShowNotesDrawer] = useState<boolean>(false);
  const [playingNoteId, setPlayingNoteId] = useState<string | null>(null);
  const [autoplayBlockedNoteId, setAutoplayBlockedNoteId] = useState<string | null>(null);

  const studentSocketRef = useRef<ParentSyncSocket | null>(null);
  const lastHttpSyncMsRef = useRef<number>(0);
  const lastHttpFrameMsRef = useRef<number>(0);
  const seenNoteIdsRef = useRef<Set<string>>(new Set());
  const bannerAudioRef = useRef<HTMLAudioElement | null>(null);

  // New subject quick-add state
  const [newSubjName, setNewSubjName] = useState<string>('');
  const [newCurrent, setNewCurrent] = useState<number>(65);
  const [newMax, setNewMax] = useState<number>(GRADING_SCALES[profile.gradingScale].defaultMax);
  const [newTarget, setNewTarget] = useState<number>(85);
  const [newExamDate, setNewExamDate] = useState<string>(defaultExamDateISO());
  const [newDifficulty, setNewDifficulty] = useState<number>(3);
  const [markNotice, setMarkNotice] = useState<string | null>(null);

  const prediction = useMemo(() => predictSchoolPerformance(profile), [profile]);
  const scheduleStartTime = profile.dailyScheduleStartTime || '16:30';
  const scheduleBlocks = useMemo<StudyTaskBlock[]>(() => {
    if (profile.dailyScheduleBlocks && profile.dailyScheduleBlocks.length > 0) {
      return profile.dailyScheduleBlocks;
    }
    return buildInitialStudyTaskBlocks(profile, scheduleStartTime);
  }, [profile, scheduleStartTime]);
  const consistencySnapshot = useMemo(
    () =>
      buildStudyConsistencySnapshot({
        dailyHours: profile.dailyHours,
        focusSessions: profile.focusSessions,
        teacherChecks: profile.teacherChecks,
        scheduleBlocks,
        scheduleLines: liveScheduleLines,
        liveBeacon,
      }),
    [
      profile.dailyHours,
      profile.focusSessions,
      profile.teacherChecks,
      scheduleBlocks,
      liveScheduleLines,
      liveBeacon,
    ]
  );
  const masteryBreakdown = useMemo(
    () => buildSubjectMasteryBreakdown(profile, scheduleBlocks),
    [profile, scheduleBlocks]
  );
  const boardDisplay = getDisplayBoardName(
    profile.board,
    profile.state,
    profile.customBoard,
    profile.country
  );
  const passThreshold = getPassThresholdPercent(profile.board, profile.state);
  const activeShareCode = (profile.shareCode || 'STUDY1').toUpperCase();

  const playEncouragementNoteAudio = useCallback((note: ParentEncouragementNote) => {
    if (bannerAudioRef.current) {
      try {
        bannerAudioRef.current.pause();
        bannerAudioRef.current.src = '';
      } catch {
        // Ignore cleanup errors
      }
      bannerAudioRef.current = null;
    }
    setAutoplayBlockedNoteId(null);

    if (note.mode === 'audio' && note.audioDataUrl) {
      try {
        const audio = new Audio(note.audioDataUrl);
        bannerAudioRef.current = audio;
        setPlayingNoteId(note.id);
        audio.onended = () => {
          if (bannerAudioRef.current === audio) bannerAudioRef.current = null;
          setPlayingNoteId((cur) => (cur === note.id ? null : cur));
        };
        audio.onerror = () => {
          if (bannerAudioRef.current === audio) bannerAudioRef.current = null;
          setPlayingNoteId((cur) => (cur === note.id ? null : cur));
        };
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            setPlayingNoteId((cur) => (cur === note.id ? null : cur));
            setAutoplayBlockedNoteId(note.id);
          });
        }
      } catch {
        setPlayingNoteId(null);
        setAutoplayBlockedNoteId(note.id);
      }
      return;
    }

    if (note.text) {
      speakWithSweetVoice(`${note.senderLabel || 'Parent'} says: ${note.text}`, {
        voicePersona: 'Zephyr',
        langMode: 'english',
        onStart: () => setPlayingNoteId(note.id),
        onEnd: () => setPlayingNoteId((cur) => (cur === note.id ? null : cur)),
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (bannerAudioRef.current) {
        try {
          bannerAudioRef.current.pause();
          bannerAudioRef.current.src = '';
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  // Connect student WebSocket room relay for instant camera frame, progression & parent note sync
  useEffect(() => {
    if (profile.parentSyncEnabled === false) return;
    const sock = new ParentSyncSocket();
    studentSocketRef.current = sock;
    sock.connect(activeShareCode, 'student', {
      onStatusChange: (status) => setSocketStatus(status),
      onPresence: ({ connectedParents: count }) => setConnectedParents(count),
      onInit: ({ room: initRoom, connectedParents: count }) => {
        setConnectedParents(count);
        const initNotes = initRoom?.encouragementNotes || [];
        if (initNotes.length > 0) {
          setEncouragementNotes(initNotes);
          const firstUnseen = initNotes.find(
            (n) => !n.acknowledgedAt && !seenNoteIdsRef.current.has(n.id)
          );
          initNotes.forEach((n) => seenNoteIdsRef.current.add(n.id));
          if (firstUnseen) {
            setActiveBannerNoteId(firstUnseen.id);
          }
        }
      },
      onEncouragementNote: ({ note }) => {
        setEncouragementNotes((prev) => {
          const exists = prev.some((n) => n.id === note.id);
          return exists
            ? prev.map((n) => (n.id === note.id ? { ...n, ...note } : n))
            : [note, ...prev].slice(0, 20);
        });
        if (!seenNoteIdsRef.current.has(note.id)) {
          seenNoteIdsRef.current.add(note.id);
          setActiveBannerNoteId(note.id);
          playGentleNoteChime();
          if (note.mode === 'audio' && note.audioDataUrl) {
            window.setTimeout(() => playEncouragementNoteAudio(note), 320);
          } else if (note.mode === 'text' && note.speakAloud) {
            window.setTimeout(() => playEncouragementNoteAudio(note), 320);
          }
        }
      },
      onNoteAcknowledged: ({ noteId, acknowledgedAt }) => {
        setEncouragementNotes((prev) =>
          prev.map((n) => (n.id === noteId ? { ...n, acknowledgedAt } : n))
        );
      },
      onCameraRequest: ({ senderLabel, requestedAt, event }) => {
        setCameraRequestAlert({ from: senderLabel, requestedAt });
        playGentleNoteChime();
        if (event) {
          setLiveEvents((cur) =>
            cur.some((e) => e.id === event.id) ? cur : [event, ...cur].slice(0, 30)
          );
        }
      },
    });

    return () => {
      sock.disconnect();
      studentSocketRef.current = null;
    };
  }, [activeShareCode, profile.parentSyncEnabled, playEncouragementNoteAudio]);

  useEffect(() => {
    if (!requestedSubTab) return;
    setSubTab(requestedSubTab.tab);
    if (requestedSubTab.autoStartCamera) {
      setCameraAutoStartTs(requestedSubTab.ts);
    }
  }, [requestedSubTab]);

  // Keep cross-device Parent Portal synced via WebSocket + periodic HTTP checkpoint
  useEffect(() => {
    if (profile.parentSyncEnabled === false) return;
    const payload = buildParentSyncPayload(
      profile,
      {
        ...liveBeacon,
        activeTab: subTab,
        activeActivity: TAB_ACTIVITY_MAP[subTab],
      },
      {
        scheduleLines: liveScheduleLines,
        liveEvents,
      }
    );
    studentSocketRef.current?.sendRoomState(payload);
    const now = Date.now();
    if (now - lastHttpSyncMsRef.current > 8000) {
      lastHttpSyncMsRef.current = now;
      publishParentSync(payload);
    }
  }, [profile, liveBeacon, liveScheduleLines, liveEvents, subTab]);

  // Log tab switches to Parent Portal timeline
  const handleSelectSubTab = useCallback((nextTab: BoardSubTab) => {
    setSubTab((prevTab) => {
      if (prevTab !== nextTab) {
        const evt: ParentLiveEvent = {
          id: `evt_tab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          type: 'activity_switch',
          title: TAB_ACTIVITY_MAP[nextTab],
          detail: `Student opened the ${
            nextTab === 'schedule'
              ? 'Daily Study Schedule Builder'
              : nextTab === 'doubt'
              ? 'Books & Doubt Agent'
              : nextTab === 'teacher'
              ? 'AI Human Teacher'
              : nextTab === 'camera'
              ? 'Focus Camera'
              : nextTab === 'marks'
              ? 'Board & Marks'
              : 'Exam Plan'
          } workspace.`,
          severity: 'info',
        };
        setLiveEvents((cur) => [evt, ...cur].slice(0, 30));
        studentSocketRef.current?.sendLiveEvent(evt);
      }
      return nextTab;
    });
  }, []);

  const handleBeaconChange = useCallback((next: Partial<LiveStudyBeacon>) => {
    setLiveBeacon(next);
  }, []);

  const handleScheduleLinesChange = useCallback((lines: ParentScheduleLineSnapshot[]) => {
    setLiveScheduleLines(lines);
  }, []);

  const handleLiveFrame = useCallback(
    (frame: LiveFramePayload) => {
      if (profile.parentSyncEnabled === false) return;
      const enriched: LiveFramePayload = {
        ...frame,
        beacon: {
          ...(frame.beacon || {}),
          activeTab: subTab,
          activeActivity: TAB_ACTIVITY_MAP[subTab],
        },
      };
      const sentViaWs = studentSocketRef.current?.sendLiveFrame(enriched) ?? false;
      const now = Date.now();
      // Fallback to HTTP relay if WebSocket is reconnecting, plus periodic snapshot hydration for newly joined parents
      if (!sentViaWs || (enriched.cameraActive && enriched.dataUrl && now - lastHttpFrameMsRef.current > 4500)) {
        lastHttpFrameMsRef.current = now;
        void postLiveFrame(activeShareCode, enriched);
      }
      if (enriched.cameraActive) {
        setCameraRequestAlert(null);
      }
    },
    [subTab, activeShareCode, profile.parentSyncEnabled]
  );

  const handleLiveEvent = useCallback((evt: ParentLiveEvent) => {
    setLiveEvents((cur) => [evt, ...cur].slice(0, 30));
    studentSocketRef.current?.sendLiveEvent(evt);
  }, []);

  const handleChangeSchedule = useCallback(
    (nextBlocks: StudyTaskBlock[], nextStartTime?: string, toggledBlock?: StudyTaskBlock) => {
      const todayIso = new Date().toISOString().slice(0, 10);
      onUpdateProfile({
        ...profile,
        dailyScheduleStartTime: nextStartTime ?? profile.dailyScheduleStartTime ?? '16:30',
        dailyScheduleDate: todayIso,
        dailyScheduleBlocks: nextBlocks,
        updatedAt: new Date().toISOString(),
      });

      const snapshotLines: ParentScheduleLineSnapshot[] = nextBlocks.map((b, idx) => ({
        order: idx + 1,
        subject: b.subject,
        durationMinutes: b.durationMinutes,
        breakMinutes: b.breakMinutes,
        focusGoal: b.taskTitle,
        status: b.completed ? 'completed' : 'pending',
        elapsedSec: b.completed ? b.durationMinutes * 60 : 0,
        focusedSec: b.completed ? b.durationMinutes * 60 : 0,
        drowsyAlerts: 0,
        distractionAlerts: 0,
      }));
      setLiveScheduleLines(snapshotLines);

      if (toggledBlock) {
        handleLiveEvent({
          id: `evt_chk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: new Date().toISOString(),
          type: 'block_completed',
          title: toggledBlock.completed
            ? `Checked Off: ${toggledBlock.subject}`
            : `Reopened Block: ${toggledBlock.subject}`,
          detail: `${toggledBlock.taskTitle} (${toggledBlock.durationMinutes}m slot)`,
          severity: toggledBlock.completed ? 'good' : 'info',
        });
      }
    },
    [profile, onUpdateProfile, handleLiveEvent]
  );

  const handleSyncBlockCompletedFromCamera = useCallback(
    (order: number, subject: string, completed: boolean) => {
      const idx = scheduleBlocks.findIndex((b, i) => b.subject === subject && i + 1 === order);
      const fallbackIdx = idx >= 0 ? idx : scheduleBlocks.findIndex((b) => b.subject === subject && !b.completed);
      if (fallbackIdx < 0) return;
      const updated = scheduleBlocks.map((b, i) =>
        i === fallbackIdx
          ? { ...b, completed, completedAt: completed ? new Date().toISOString() : undefined }
          : b
      );
      onUpdateProfile({
        ...profile,
        dailyScheduleDate: new Date().toISOString().slice(0, 10),
        dailyScheduleBlocks: updated,
        updatedAt: new Date().toISOString(),
      });
    },
    [scheduleBlocks, profile, onUpdateProfile]
  );

  const handleStartFocusBlock = useCallback(
    (blk: StudyTaskBlock) => {
      setFocusTargetBlock({ id: blk.id, subject: blk.subject, order: blk.order, ts: Date.now() });
      handleSelectSubTab('camera');
    },
    [handleSelectSubTab]
  );

  const handleAddBookToSchedule = useCallback(
    (book: StandardBookEntry) => {
      const lastBlock = scheduleBlocks[scheduleBlocks.length - 1];
      const nextStart = lastBlock
        ? addMinutesToTimeString(
            lastBlock.startTime,
            lastBlock.durationMinutes + lastBlock.breakMinutes
          )
        : scheduleStartTime;
      const newBlock: StudyTaskBlock = {
        id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        order: scheduleBlocks.length + 1,
        subject: book.subject,
        taskTitle: `Read ${book.title} (${book.standard})`,
        startTime: nextStart,
        durationMinutes: 35,
        breakMinutes: 10,
        priority: 'Needs Focus',
        completed: false,
        source: 'custom',
      };
      handleChangeSchedule([...scheduleBlocks, newBlock]);
    },
    [scheduleBlocks, scheduleStartTime, handleChangeSchedule]
  );

  const handleSaveSession = (session: FocusSessionLog) => {
    onUpdateProfile({
      ...profile,
      focusSessions: [session, ...profile.focusSessions],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveTeacherCheck = (result: TeacherCheckResult) => {
    const evt: ParentLiveEvent = {
      id: `evt_qa_${Date.now()}`,
      timestamp: new Date().toISOString(),
      type: 'teacher_check',
      title: `AI Teacher Q&A: ${result.subject} (${result.masteryScore}%)`,
      detail: `${result.chapter} — ${result.questionsAnswered} questions answered. ${result.summaryNote}`,
      severity: result.masteryScore >= 70 ? 'good' : 'warn',
    };
    handleLiveEvent(evt);
    onUpdateProfile({
      ...profile,
      teacherChecks: [result, ...(profile.teacherChecks || [])],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAcknowledgeNote = useCallback((noteId: string) => {
    const ackTime = new Date().toISOString();
    setEncouragementNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, acknowledgedAt: ackTime } : n))
    );
    studentSocketRef.current?.sendNoteAcknowledgement(noteId, ackTime);
    window.setTimeout(() => {
      setActiveBannerNoteId((cur) => (cur === noteId ? null : cur));
    }, 1200);
  }, []);

  const activeBannerNote = useMemo(
    () => encouragementNotes.find((n) => n.id === activeBannerNoteId) || null,
    [encouragementNotes, activeBannerNoteId]
  );

  const unacknowledgedNotesCount = useMemo(
    () => encouragementNotes.filter((n) => !n.acknowledgedAt).length,
    [encouragementNotes]
  );

  const handleCopyParentLink = async () => {
    const url = `${window.location.origin}/parent?code=${activeShareCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleGenerateQuickPin = async () => {
    setQuickPinState((prev) => ({
      pin: prev?.pin || '......',
      expiresAtMs: prev?.expiresAtMs || Date.now() + 10 * 60 * 1000,
      loading: true,
    }));
    const res = await generateQuickPairingPin(activeShareCode);
    if (res.ok && res.pin) {
      const expMs = res.expiresAt ? new Date(res.expiresAt).getTime() : Date.now() + 10 * 60 * 1000;
      setQuickPinState({ pin: res.pin, expiresAtMs: expMs, loading: false });
      window.setTimeout(() => {
        setQuickPinState((cur) => (cur && cur.expiresAtMs <= Date.now() ? null : cur));
      }, 10 * 60 * 1000 + 500);
    } else {
      setQuickPinState(null);
    }
  };

  const handleRotateShareCode = async () => {
    await revokeParentShareCode(activeShareCode);
    setQuickPinState(null);
    const nextCode = generateShareCode();
    onUpdateProfile({
      ...profile,
      shareCode: nextCode,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim()) {
      setMarkNotice('Please enter a subject name.');
      return;
    }
    const cleanName = newSubjName.trim();
    const existingIdx = profile.subjects.findIndex(
      (s) => s.subject.toLowerCase() === cleanName.toLowerCase()
    );

    const nextSubject: SubjectMark = {
      id: existingIdx >= 0 ? profile.subjects[existingIdx].id : `sub_${Date.now()}`,
      subject: cleanName,
      currentScore: newCurrent,
      maxScore: Math.max(1, newMax),
      targetScore: newTarget,
      examDate: newExamDate,
      difficulty: newDifficulty,
    };

    const nextSubjects =
      existingIdx >= 0
        ? profile.subjects.map((s, i) => (i === existingIdx ? nextSubject : s))
        : [...profile.subjects, nextSubject];

    onUpdateProfile({
      ...profile,
      subjects: nextSubjects,
      updatedAt: new Date().toISOString(),
    });
    setNewSubjName('');
    setMarkNotice(`Saved marks for ${cleanName}.`);
  };

  const handleLoadStarterSubjects = () => {
    const scaleMax = GRADING_SCALES[profile.gradingScale].defaultMax;
    const starter = defaultSubjectsFor(profile.standard, profile.stream).map((name, idx) => ({
      id: `sub_${Date.now()}_${idx}`,
      subject: name,
      currentScore: Number((scaleMax * 0.68).toFixed(1)),
      maxScore: scaleMax,
      targetScore: Number((scaleMax * 0.88).toFixed(1)),
      examDate: defaultExamDateISO(),
      difficulty: 3,
    }));
    onUpdateProfile({
      ...profile,
      subjects: starter,
      updatedAt: new Date().toISOString(),
    });
    setMarkNotice('Starter subjects loaded for this class.');
  };

  const showStreamSelector =
    profile.standard.startsWith('Class 11') ||
    profile.standard.startsWith('Class 12') ||
    profile.standard.startsWith('Undergraduate');

  return (
    <div className="space-y-6">
      {/* Profile Context Header + Cross-Device Parent Link Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-display font-bold text-sm flex items-center justify-center shrink-0">
              {profile.studentName
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('') || 'ST'}
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {profile.studentName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 mt-1">
                <span>{boardDisplay}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.country ? `${profile.state}, ${profile.country}` : profile.state}</span>
                {profile.areaLocality && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{profile.areaLocality}</span>
                  </>
                )}
                {profile.schoolName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{profile.schoolName}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{profile.standard}</span>
                <span aria-hidden="true">·</span>
                <span>Pass mark: {passThreshold}%</span>
                <span aria-hidden="true">·</span>
                <span>Logged by {profile.loggerName}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRequestNewStudent}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap"
            >
              Switch / Register Student
            </button>
          </div>
        </div>

        {/* Live Parent App Pairing Strip (Standalone Parent Companion) */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-700">
            <HeartHandshake className="w-4 h-4 text-blue-700 shrink-0" />
            <span>Parent Pairing Code:</span>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 font-mono font-bold tracking-wider text-blue-800">
              {activeShareCode}
            </span>

            {quickPinState && quickPinState.expiresAtMs > Date.now() && (
              <span className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 font-mono font-bold tracking-wider text-teal-800 tabular-nums">
                10-Min PIN: {quickPinState.pin}
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ml-1 ${
                connectedParents > 0
                  ? 'text-teal-700 font-semibold'
                  : socketStatus === 'connected'
                  ? 'text-slate-600'
                  : 'text-amber-700'
              }`}
            >
              <Radio
                className={`w-3.5 h-3.5 ${
                  connectedParents > 0
                    ? 'text-teal-600'
                    : socketStatus === 'connected'
                    ? 'text-blue-600'
                    : 'text-amber-600'
                }`}
              />
              <span>
                {connectedParents > 0
                  ? `${connectedParents} Parent Viewing Live`
                  : socketStatus === 'connected'
                  ? 'Parent App Sync Ready'
                  : 'Sync Reconnecting...'}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {encouragementNotes.length > 0 && (
              <button
                type="button"
                onClick={() => setShowNotesDrawer((open) => !open)}
                className={`min-h-[34px] px-3 py-1 rounded-lg border font-medium flex items-center gap-1.5 whitespace-nowrap ${
                  unacknowledgedNotesCount > 0
                    ? 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                }`}
              >
                <MessageSquareHeart className="w-3.5 h-3.5" />
                <span>
                  Parent Notes ({encouragementNotes.length})
                  {unacknowledgedNotesCount > 0 ? ` · ${unacknowledgedNotesCount} new` : ''}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleGenerateQuickPin}
              disabled={Boolean(quickPinState?.loading)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-800 flex items-center gap-1 whitespace-nowrap"
              title="Generate a temporary 6-digit numeric PIN valid for 10 minutes"
            >
              <KeyRound className="w-3.5 h-3.5 text-blue-700" />
              <span>{quickPinState?.loading ? 'Creating...' : '10-Min PIN'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyParentLink}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Parent App Link Copied' : 'Copy Parent Link'}</span>
            </button>

            <button
              type="button"
              onClick={handleRotateShareCode}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700 flex items-center gap-1 whitespace-nowrap"
              title="Generate a fresh Share Code and unlink older code"
            >
              <RefreshCw className="w-3 h-3" />
              <span>New Code</span>
            </button>

            <a
              href={`/parent?code=${encodeURIComponent(activeShareCode)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Parent App</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Parent Request for Live Camera */}
      {cameraRequestAlert && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Video className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-amber-950">
                {cameraRequestAlert.from} requested your Live Study Desk Camera
              </div>
              <p className="text-xs text-amber-900 mt-0.5">
                Start or resume your Focus Camera so they can check in on your study progress live.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSubTab('camera');
                setCameraAutoStartTs(Date.now());
                setCameraRequestAlert(null);
              }}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Open &amp; Start Camera</span>
            </button>
            <button
              type="button"
              onClick={() => setCameraRequestAlert(null)}
              className="min-h-[40px] px-3 py-2 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-xs font-medium text-amber-950 whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Live Parent Encouragement Banner */}
      {activeBannerNote && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <MessageSquareHeart className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-blue-800">
                  <span className="font-bold">
                    Encouragement from {activeBannerNote.senderLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {new Date(activeBannerNote.timestamp).toLocaleTimeString()}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeBannerNote.mode === 'audio' ? 'Voice Note' : 'Live Study Note'}
                  </span>
                </div>
                <p className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                  {activeBannerNote.text}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="Dismiss parent note banner"
              onClick={() => setActiveBannerNoteId(null)}
              className="min-h-[36px] min-w-[36px] rounded-lg border border-blue-200 bg-white hover:bg-blue-100 text-slate-600 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
              {activeBannerNote.mode === 'audio' && activeBannerNote.audioDataUrl ? (
                <>
                  <audio
                    controls
                    src={activeBannerNote.audioDataUrl}
                    className="h-9 max-w-xs"
                  />
                  <button
                    type="button"
                    onClick={() => playEncouragementNoteAudio(activeBannerNote)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                      autoplayBlockedNoteId === activeBannerNote.id
                        ? 'bg-blue-700 hover:bg-blue-800 text-white'
                        : 'border border-blue-300 bg-white hover:bg-blue-100 text-blue-900'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>
                      {playingNoteId === activeBannerNote.id
                        ? 'Playing Voice Note...'
                        : autoplayBlockedNoteId === activeBannerNote.id
                        ? 'Tap to Play Voice Note'
                        : 'Replay Voice Note'}
                    </span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => playEncouragementNoteAudio(activeBannerNote)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-blue-300 bg-white hover:bg-blue-100 text-blue-900 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>
                    {playingNoteId === activeBannerNote.id ? 'Reading Aloud...' : 'Listen Aloud'}
                  </span>
                </button>
              )}
            </div>

            {activeBannerNote.acknowledgedAt ? (
              <span className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4" />
                <span>Thanks Sent to {activeBannerNote.senderLabel}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => handleAcknowledgeNote(activeBannerNote.id)}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Send Thanks &amp; Keep Studying</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Expandable Parent Encouragement History Drawer */}
      {showNotesDrawer && encouragementNotes.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="w-4 h-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Messages from Parent ({encouragementNotes.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowNotesDrawer(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Hide
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {encouragementNotes.map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-900">
                    From {n.senderLabel} · {n.mode === 'audio' ? 'Voice Note' : 'Text'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {new Date(n.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-xs text-slate-800">{n.text}</p>
                {n.mode === 'audio' && n.audioDataUrl && (
                  <audio controls src={n.audioDataUrl} className="w-full h-8" />
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => playEncouragementNoteAudio(n)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 inline-flex items-center gap-1"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-blue-700" />
                    <span>{playingNoteId === n.id ? 'Playing...' : 'Play'}</span>
                  </button>

                  {n.acknowledgedAt ? (
                    <span className="text-[11px] font-semibold text-teal-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Thanked</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAcknowledgeNote(n.id)}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Send Thanks</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-tab Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => handleSelectSubTab('predict')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            subTab === 'predict'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Exam Plan &amp; Predictor</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectSubTab('schedule')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            subTab === 'schedule'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <ListTodo className="w-3.5 h-3.5" />
          <span>Daily Study Schedule</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectSubTab('books')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            subTab === 'books'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <Library className="w-3.5 h-3.5" />
          <span>Std 1–12 Books List</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectSubTab('doubt')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            subTab === 'doubt'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          <span>Books &amp; Doubt Agent</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectSubTab('teacher')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            subTab === 'teacher'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>AI Human Teacher &amp; Q&amp;A</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectSubTab('camera')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            subTab === 'camera'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Focus &amp; Interest Camera</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectSubTab('marks')}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
            subTab === 'marks'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Board &amp; Marks Setup</span>
        </button>
      </div>

      {/* Sub-tab 1: School Exam Performance Predictor & Time-to-Exam Plan */}
      {subTab === 'predict' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-white to-slate-50/70 border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs hover:border-blue-300 transition-all duration-200">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Current Overall Average</div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-slate-900 mt-1.5">
                {prediction.overallCurrentPct.toFixed(1)}%
              </div>
              <div className="text-xs text-slate-600 mt-1 font-medium">
                Target: {prediction.overallTargetPct.toFixed(1)}%
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-blue-50/40 border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs hover:border-blue-400 transition-all duration-200">
              <div className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Projected Final Score</div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-blue-800 mt-1.5">
                {prediction.projectedFinalPct.toFixed(1)}%
              </div>
              <div className="text-xs text-slate-600 mt-1 font-medium truncate">
                Pass: {prediction.passProbability}% · 75%+: {prediction.distinctionProbability}%
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-teal-50/40 border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs hover:border-teal-400 transition-all duration-200">
              <div className="text-xs font-semibold text-teal-700 uppercase tracking-wide">Time Needed for Target</div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-teal-800 mt-1.5">
                ~{prediction.estimatedWeeksToReadiness} wks
              </div>
              <div className="text-xs text-slate-600 mt-1 font-medium truncate">
                Nearest exam in {prediction.minDaysLeft} days
              </div>
            </div>

            <div className="bg-gradient-to-br from-white to-slate-50/70 border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs hover:border-slate-300 transition-all duration-200">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Camera Study Focus</div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-slate-900 mt-1.5">
                {prediction.avgFocusScore !== null ? `${prediction.avgFocusScore}%` : 'No logs'}
              </div>
              <div className="text-xs text-slate-600 mt-1 font-medium truncate">
                {prediction.totalFocusMinutes}m focused · {prediction.totalDrowsyAlerts} sleep alerts
              </div>
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
              prediction.feasible && prediction.projectedFinalPct >= passThreshold + 5
                ? 'bg-teal-50 border-teal-200 text-teal-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            {prediction.feasible && prediction.projectedFinalPct >= passThreshold + 5 ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-teal-700 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
            )}
            <div>
              <div className="font-semibold">{prediction.verdictTitle}</div>
              <p className="text-xs mt-1 leading-relaxed">{prediction.verdictDetail}</p>
              <p className="text-xs mt-1 font-mono tabular-nums">
                Your budget: {prediction.availableDailyHours}h/day · Estimated required: {prediction.requiredDailyHours}h/day
              </p>
            </div>
          </div>

          {prediction.subjects.length > 0 ? (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                  <VerticalBarChart
                    title="Subject-Wise Forecast: Current vs Projected vs Target (%)"
                    maxY={100}
                    unit="%"
                    primaryLabel="Current %"
                    secondaryLabel="Projected %"
                    tertiaryLabel="Target %"
                    data={prediction.subjects.map((s) => ({
                      label: s.subject,
                      value: s.currentPct,
                      secondaryValue: s.projectedPct,
                      tertiaryValue: s.targetPct,
                      sublabel: `${s.daysLeft}d left`,
                    }))}
                  />
                </div>

                {/* Interactive Daily Time-Blocked Schedule Summary */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-700" />
                      <h3 className="text-base font-semibold text-slate-900">
                        Today&apos;s Daily Study Schedule
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSubTab('schedule')}
                      className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                    >
                      Edit Time Blocks
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    Check off tasks directly below or customize time blocks and priorities in the Daily Study Schedule builder.
                  </p>
                  <div className="divide-y divide-slate-100">
                    {scheduleBlocks.map((blk) => {
                      const endTime = addMinutesToTimeString(blk.startTime, blk.durationMinutes);
                      return (
                        <div key={blk.id} className="py-2.5 flex items-start gap-2.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={blk.completed}
                            aria-label={`Mark ${blk.subject} block complete`}
                            onClick={() => {
                              const nextCompleted = !blk.completed;
                              const toggled = {
                                ...blk,
                                completed: nextCompleted,
                                completedAt: nextCompleted ? new Date().toISOString() : undefined,
                              };
                              handleChangeSchedule(
                                scheduleBlocks.map((b) => (b.id === blk.id ? toggled : b)),
                                scheduleStartTime,
                                toggled
                              );
                            }}
                            className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              blk.completed
                                ? 'bg-teal-600 border-teal-600 text-white'
                                : 'bg-white border-slate-300 text-transparent hover:border-blue-600'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span
                                className={`font-semibold truncate ${
                                  blk.completed ? 'line-through text-slate-500' : 'text-slate-900'
                                }`}
                              >
                                {blk.order}. {blk.subject}
                              </span>
                              <span className="font-mono tabular-nums text-blue-700 font-medium shrink-0">
                                {formatTime12h(blk.startTime)}–{formatTime12h(endTime)} ({blk.durationMinutes}m)
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 truncate">{blk.taskTitle}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <SubjectMasteryBreakdownChart
                items={masteryBreakdown}
                passThreshold={passThreshold}
                onLaunchTeacher={(subj) => {
                  setTeacherSubject(subj);
                  setTeacherChapterId(undefined);
                  handleSelectSubTab('teacher');
                }}
                onLaunchFocusCamera={(subj) => {
                  const matchBlk =
                    scheduleBlocks.find(
                      (b) => b.subject.toLowerCase() === subj.toLowerCase() && !b.completed
                    ) ||
                    scheduleBlocks.find((b) =>
                      b.subject.toLowerCase().includes(subj.toLowerCase())
                    );
                  if (matchBlk) {
                    setFocusTargetBlock({
                      id: matchBlk.id,
                      subject: matchBlk.subject,
                      order: matchBlk.order,
                      ts: Date.now(),
                    });
                  }
                  handleSelectSubTab('camera');
                }}
              />

              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                <h3 className="text-base font-semibold text-slate-900 mb-3">
                  Subject Time-to-Target & Recommended Study Method
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-medium">Subject</th>
                        <th className="py-2 pr-3 font-medium text-right">Current</th>
                        <th className="py-2 pr-3 font-medium text-right">Projected</th>
                        <th className="py-2 pr-3 font-medium text-right">Target</th>
                        <th className="py-2 pr-3 font-medium text-right">Est. Days Needed</th>
                        <th className="py-2 pr-3 font-medium text-right">Daily Time</th>
                        <th className="py-2 pr-3 font-medium">Status</th>
                        <th className="py-2 font-medium">How to Study</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {prediction.subjects.map((s) => (
                        <tr key={s.subject} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 font-medium text-slate-900">{s.subject}</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{s.currentPct}%</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-blue-700">
                            {s.projectedPct}%
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{s.targetPct}%</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                            ~{s.estimatedDaysToTarget}d
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                            {s.allocatedMinutesPerDay}m
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`font-medium ${
                                s.status === 'Urgent Attention'
                                  ? 'text-rose-700'
                                  : s.status === 'Needs Focus'
                                  ? 'text-amber-700'
                                  : 'text-teal-700'
                              }`}
                            >
                              {s.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-600">{s.studyMethod}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
              <p className="text-sm text-slate-600">
                No subjects added yet. Add subjects in Board & Marks Setup to generate a forecast.
              </p>
              <button
                type="button"
                onClick={() => handleSelectSubTab('marks')}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium"
              >
                Add Subject Marks
              </button>
            </div>
          )}

          <StudyConsistencyHeatmap
            snapshot={consistencySnapshot}
            studentFirstName={profile.studentName.split(' ')[0]}
            viewerRole="student"
            onQuickStartStudy={() => handleSelectSubTab('camera')}
          />
        </div>
      )}

      {/* Sub-tab 1b: Interactive Daily Study Schedule Builder */}
      {subTab === 'schedule' && (
        <StudyScheduleBuilder
          profile={profile}
          blocks={scheduleBlocks}
          startTime={scheduleStartTime}
          onChangeSchedule={handleChangeSchedule}
          onStartFocusBlock={handleStartFocusBlock}
        />
      )}

      {/* Sub-tab 2a: Complete Standard-Wise Books Directory (Std 1 to 12 & UG) */}
      {subTab === 'books' && (
        <StandardBooksDirectory
          profile={profile}
          onAddBookToSchedule={handleAddBookToSchedule}
          onAskDoubtAboutBook={(book, specificChapter) => {
            setDoubtPromptDraft({
              text: specificChapter
                ? `Explain chapter "${specificChapter}" from "${book.title}" for ${book.standard} (${book.boardLabel} · ${book.subject}) with key formulas and solved questions.`
                : `Give me the chapter-wise study guide and key concepts from "${book.title}" for ${book.standard} (${book.boardLabel} · ${book.subject}).`,
              ts: Date.now(),
            });
            handleSelectSubTab('doubt');
          }}
          onStudyBookWithTeacher={(subj) => {
            setTeacherSubject(subj);
            handleSelectSubTab('teacher');
          }}
        />
      )}

      {/* Sub-tab 2: Class-Wise Books, PDF Upload & Voice Doubt Solver */}
      {subTab === 'doubt' && (
        <DoubtSolverPanel
          profile={profile}
          initialQuestionPrompt={doubtPromptDraft}
          onLaunchTeacherForChapter={(subj, chapId) => {
            setTeacherSubject(subj);
            setTeacherChapterId(chapId);
            handleSelectSubTab('teacher');
          }}
        />
      )}

      {/* Sub-tab 3: Human-Like AI Teacher & Post-Study Q&A */}
      {subTab === 'teacher' && (
        <HumanTeacherPanel
          profile={profile}
          initialSubject={teacherSubject}
          initialChapterId={teacherChapterId}
          onSaveTeacherCheck={handleSaveTeacherCheck}
        />
      )}

      {/* Sub-tab 4: Live Focus & Interest Camera (kept rendered offscreen non-display:none so video keeps streaming across sub-tabs) */}
      <div
        className={
          subTab === 'camera'
            ? ''
            : 'fixed -left-[12000px] top-0 w-[960px] h-[680px] opacity-0 pointer-events-none overflow-hidden'
        }
        aria-hidden={subTab !== 'camera'}
      >
        <FocusCameraPanel
          profile={profile}
          customScheduleBlocks={scheduleBlocks}
          focusTargetBlock={focusTargetBlock}
          autoStartTrigger={cameraAutoStartTs}
          onSyncBlockCompleted={handleSyncBlockCompletedFromCamera}
          onSaveSession={handleSaveSession}
          onBeaconChange={handleBeaconChange}
          onScheduleLinesChange={handleScheduleLinesChange}
          onLiveFrame={handleLiveFrame}
          onLiveEvent={handleLiveEvent}
          onLaunchTeacherQa={(subj) => {
            setTeacherSubject(subj);
            setTeacherChapterId(undefined);
            handleSelectSubTab('teacher');
          }}
        />
      </div>

      {/* Sub-tab 4: Board & Marks Editor */}
      {subTab === 'marks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Worldwide Board, Standard & Study Budget
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Country / Region
                </label>
                <select
                  value={profile.country || 'India'}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      country: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {GLOBAL_COUNTRIES_AND_REGIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {(profile.country || 'India') === 'India' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    State / Union Territory
                  </label>
                  <select
                    value={profile.state}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        state: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {INDIAN_STATES_AND_BOARDS.map((s) => (
                      <option key={s.state} value={s.state}>
                        {s.state}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Education Board
                </label>
                <select
                  value={profile.board}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      board: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {BOARDS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id === 'STATE' && (profile.country || 'India') === 'India'
                        ? `${profile.state} State Board — ${getStateBoardDetails(profile.state).boardName}`
                        : b.name}
                    </option>
                  ))}
                </select>
              </div>

              {profile.board === 'CUSTOM' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Custom World Board Name
                  </label>
                  <input
                    type="text"
                    value={profile.customBoard}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        customBoard: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Area / Locality
                  </label>
                  <input
                    type="text"
                    value={profile.areaLocality || ''}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        areaLocality: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    placeholder="e.g. Andheri West"
                    className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    School / College
                  </label>
                  <input
                    type="text"
                    value={profile.schoolName}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        schoolName: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    placeholder="e.g. Delhi Public School"
                    className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Class / Standard / Year
                </label>
                <select
                  value={profile.standard}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      standard: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {STANDARDS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {showStreamSelector && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Stream / Specialization
                  </label>
                  <select
                    value={profile.stream}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...profile,
                        stream: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {STREAMS.map((str) => (
                      <option key={str} value={str}>
                        {str}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Grading Scale
                </label>
                <select
                  value={profile.gradingScale}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      gradingScale: e.target.value as GradingScaleKey,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {Object.values(GRADING_SCALES).map((sc) => (
                    <option key={sc.key} value={sc.key}>
                      {sc.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                  <span>Daily self-study hours</span>
                  <span className="font-mono tabular-nums">{profile.dailyHours}h/day</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.5}
                  value={profile.dailyHours}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      dailyHours: Number(e.target.value),
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full accent-blue-700"
                />
              </div>

              <button
                type="button"
                onClick={handleLoadStarterSubjects}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Reset to Starter Subjects for {profile.standard}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={handleAddSubject}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h3 className="text-base font-semibold text-slate-900">
                Add or Update Subject Marks
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Subject Name
                  </label>
                  <input
                    type="text"
                    value={newSubjName}
                    onChange={(e) => setNewSubjName(e.target.value)}
                    placeholder="e.g. Mathematics / Physics"
                    className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Exam Date
                  </label>
                  <input
                    type="date"
                    value={newExamDate}
                    onChange={(e) => setNewExamDate(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-slate-700 mb-1">Current Score</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={newCurrent}
                    onChange={(e) => setNewCurrent(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-700 mb-1">Max Marks</label>
                  <input
                    type="number"
                    min={1}
                    value={newMax}
                    onChange={(e) => setNewMax(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-700 mb-1">Target Score</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={newTarget}
                    onChange={(e) => setNewTarget(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-700 mb-1">Difficulty (1-5)</label>
                  <select
                    value={newDifficulty}
                    onChange={(e) => setNewDifficulty(Number(e.target.value))}
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono"
                  >
                    {[1, 2, 3, 4, 5].map((d) => (
                      <option key={d} value={d}>
                        {d}/5
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {markNotice && (
                <div className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
                  {markNotice}
                </div>
              )}

              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Save Subject Marks</span>
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h4 className="text-sm font-semibold text-slate-900 mb-3">
                Saved Subjects ({profile.subjects.length})
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Subject</th>
                      <th className="py-2 pr-3 font-medium text-right">Current</th>
                      <th className="py-2 pr-3 font-medium text-right">Target</th>
                      <th className="py-2 pr-3 font-medium text-right">Normalized %</th>
                      <th className="py-2 pr-3 font-medium">Exam</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {profile.subjects.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{s.subject}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {s.currentScore}/{s.maxScore}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {s.targetScore}/{s.maxScore}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {normalizeScoreToPercent(s.currentScore, profile.gradingScale, s.maxScore).toFixed(1)}%
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-slate-600">{s.examDate}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateProfile({
                                ...profile,
                                subjects: profile.subjects.filter((item) => item.id !== s.id),
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className="p-1.5 text-rose-600 hover:text-rose-800"
                            aria-label={`Remove ${s.subject}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
