import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BookOpen,
  Camera,
  CameraOff,
  CheckCircle2,
  Coffee,
  Crosshair,
  Eye,
  ListChecks,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  SkipForward,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FocusSessionLog,
  LiveStudyBeacon,
  ParentLiveEvent,
  ParentScheduleLineSnapshot,
  StudentProfile,
  StudyTaskBlock,
  predictSchoolPerformance,
} from '../lib/boards';
import {
  BookFocusMode,
  BookGazeCalibration,
  FocusState,
  FrameAnalysisResult,
  StudyFocusVisionEngine,
  playFocusNudge,
  playGentleCountdownChime,
} from '../lib/focusVision';
import { LiveFramePayload } from '../lib/parentSync';

interface FocusCameraPanelProps {
  profile: StudentProfile;
  customScheduleBlocks?: StudyTaskBlock[];
  focusTargetBlock?: { id: string; subject: string; order: number; ts: number } | null;
  autoStartTrigger?: number;
  onSyncBlockCompleted?: (order: number, subject: string, completed: boolean) => void;
  onSaveSession: (session: FocusSessionLog) => void;
  onBeaconChange?: (beacon: Partial<LiveStudyBeacon>) => void;
  onScheduleLinesChange?: (lines: ParentScheduleLineSnapshot[]) => void;
  onLiveFrame?: (frame: LiveFramePayload) => void;
  onLiveEvent?: (event: ParentLiveEvent) => void;
  onLaunchTeacherQa?: (subject: string) => void;
}

type LineStatus = 'pending' | 'in_progress' | 'paused' | 'completed';

interface LiveScheduleLine {
  blockId?: string;
  order: number;
  subject: string;
  durationMinutes: number;
  breakMinutes: number;
  focusGoal: string;
  status: LineStatus;
  elapsedSec: number;
  focusedSec: number;
  drowsyAlerts: number;
  distractionAlerts: number;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildInitialLines(
  profile: StudentProfile,
  customBlocks?: StudyTaskBlock[]
): LiveScheduleLine[] {
  if (customBlocks && customBlocks.length > 0) {
    let activatedFirst = false;
    return customBlocks.map((b, idx) => {
      let status: LineStatus = b.completed ? 'completed' : 'pending';
      if (!b.completed && !activatedFirst) {
        status = 'in_progress';
        activatedFirst = true;
      }
      return {
        blockId: b.id,
        order: idx + 1,
        subject: b.subject,
        durationMinutes: b.durationMinutes,
        breakMinutes: b.breakMinutes,
        focusGoal: b.taskTitle,
        status,
        elapsedSec: 0,
        focusedSec: 0,
        drowsyAlerts: 0,
        distractionAlerts: 0,
      };
    });
  }
  const plan = predictSchoolPerformance(profile).dailySchedule;
  if (plan.length === 0) {
    return [
      {
        order: 1,
        subject: 'General Self-Study',
        durationMinutes: 40,
        breakMinutes: 10,
        focusGoal: 'Active recall + textbook practice',
        status: 'in_progress',
        elapsedSec: 0,
        focusedSec: 0,
        drowsyAlerts: 0,
        distractionAlerts: 0,
      },
    ];
  }
  return plan.map((b, idx) => ({
    order: b.order,
    subject: b.subject,
    durationMinutes: b.durationMinutes,
    breakMinutes: b.breakMinutes,
    focusGoal: b.focusGoal,
    status: idx === 0 ? 'in_progress' : 'pending',
    elapsedSec: 0,
    focusedSec: 0,
    drowsyAlerts: 0,
    distractionAlerts: 0,
  }));
}

export const FocusCameraPanel: React.FC<FocusCameraPanelProps> = ({
  profile,
  customScheduleBlocks,
  focusTargetBlock,
  autoStartTrigger,
  onSyncBlockCompleted,
  onSaveSession,
  onBeaconChange,
  onScheduleLinesChange,
  onLiveFrame,
  onLiveEvent,
  onLaunchTeacherQa,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reticleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const engineRef = useRef<StudyFocusVisionEngine | null>(null);
  const intervalRef = useRef<number | null>(null);

  const todayKey = new Date().toISOString().slice(0, 10);
  const storageKey = `spa_live_schedule_${profile.id}_${todayKey}`;

  const [scheduleLines, setScheduleLines] = useState<LiveScheduleLine[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return buildInitialLines(profile, customScheduleBlocks);
  });

  // Sync when switching student profile
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setScheduleLines(parsed);
          return;
        }
      }
    } catch {
      // Ignore
    }
    setScheduleLines(buildInitialLines(profile, customScheduleBlocks));
  }, [profile.id, storageKey]);

  // Reconcile when student edits or checks off blocks in Daily Schedule Builder
  useEffect(() => {
    if (!customScheduleBlocks || customScheduleBlocks.length === 0) return;
    setScheduleLines((prev) => {
      const prevById = new Map(prev.filter((l) => l.blockId).map((l) => [l.blockId!, l]));
      let hasInProgress = false;
      const mapped: LiveScheduleLine[] = customScheduleBlocks.map((b, idx) => {
        const existing = prevById.get(b.id) || prev.find((l) => l.subject === b.subject && l.order === idx + 1);
        let status: LineStatus = b.completed
          ? 'completed'
          : existing && existing.status !== 'completed'
          ? existing.status
          : 'pending';
        if (status === 'in_progress') {
          if (hasInProgress) status = 'pending';
          else hasInProgress = true;
        }
        return {
          blockId: b.id,
          order: idx + 1,
          subject: b.subject,
          durationMinutes: b.durationMinutes,
          breakMinutes: b.breakMinutes,
          focusGoal: b.taskTitle,
          status,
          elapsedSec: existing?.elapsedSec || 0,
          focusedSec: existing?.focusedSec || 0,
          drowsyAlerts: existing?.drowsyAlerts || 0,
          distractionAlerts: existing?.distractionAlerts || 0,
        };
      });
      if (!hasInProgress) {
        const firstOpen = mapped.findIndex((m) => m.status !== 'completed');
        if (firstOpen >= 0) mapped[firstOpen].status = 'in_progress';
      }
      return mapped;
    });
  }, [customScheduleBlocks]);

  // Activate a specific block when launched from Daily Study Schedule Builder
  useEffect(() => {
    if (!focusTargetBlock) return;
    setScheduleLines((prev) =>
      prev.map((item) => {
        const isTarget =
          (item.blockId && item.blockId === focusTargetBlock.id) ||
          (item.order === focusTargetBlock.order && item.subject === focusTargetBlock.subject);
        if (isTarget) return { ...item, status: 'in_progress' };
        if (item.status === 'in_progress') return { ...item, status: 'pending' };
        return item;
      })
    );
  }, [focusTargetBlock]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(scheduleLines));
    } catch {
      // Ignore quota errors
    }
  }, [scheduleLines, storageKey]);

  const activeLineIndex = useMemo(() => {
    const inProg = scheduleLines.findIndex((l) => l.status === 'in_progress');
    if (inProg >= 0) return inProg;
    const pausedIdx = scheduleLines.findIndex((l) => l.status === 'paused');
    if (pausedIdx >= 0) return pausedIdx;
    const pendIdx = scheduleLines.findIndex((l) => l.status === 'pending');
    return pendIdx >= 0 ? pendIdx : 0;
  }, [scheduleLines]);

  const activeLine = scheduleLines[activeLineIndex] || scheduleLines[0];
  const activeLineRef = useRef<LiveScheduleLine>(activeLine);
  activeLineRef.current = activeLine;
  const scheduleLinesRef = useRef<LiveScheduleLine[]>(scheduleLines);
  scheduleLinesRef.current = scheduleLines;

  const [breakRemainingSec, setBreakRemainingSec] = useState<number>(0);
  const breakRemainingSecRef = useRef<number>(breakRemainingSec);
  breakRemainingSecRef.current = breakRemainingSec;
  const inBreak = breakRemainingSec > 0;

  const audioPrefsKey = 'spa_focus_audio_prefs_v1';
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [drowsyLimitSec, setDrowsyLimitSec] = useState<number>(2.5);
  const [awayLimitSec, setAwayLimitSec] = useState<number>(6.0);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(audioPrefsKey);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.voiceEnabled === 'boolean') return p.voiceEnabled;
      }
    } catch {
      // Ignore
    }
    return true;
  });
  const [alertVolumePct, setAlertVolumePct] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(audioPrefsKey);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.alertVolumePct === 'number') {
          return Math.max(0, Math.min(100, p.alertVolumePct));
        }
      }
    } catch {
      // Ignore
    }
    return 75;
  });
  const [breakChimesEnabled, setBreakChimesEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(audioPrefsKey);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.breakChimesEnabled === 'boolean') return p.breakChimesEnabled;
      }
    } catch {
      // Ignore
    }
    return true;
  });
  const [cameraShareEnabled, setCameraShareEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(audioPrefsKey);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.cameraShareEnabled === 'boolean') return p.cameraShareEnabled;
      }
    } catch {
      // Ignore
    }
    return true;
  });

  const calibrationStorageKey = `spa_book_calib_${profile.id}`;
  const [bookFocusMode, setBookFocusMode] = useState<BookFocusMode>(() => {
    try {
      const raw = localStorage.getItem(audioPrefsKey);
      if (raw) {
        const p = JSON.parse(raw);
        if (p.bookFocusMode === 'screen_hybrid') return 'screen_hybrid';
      }
    } catch {
      // Ignore
    }
    return 'book_desk';
  });
  const [requireBookInView, setRequireBookInView] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(audioPrefsKey);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.requireBookInView === 'boolean') return p.requireBookInView;
      }
    } catch {
      // Ignore
    }
    return true;
  });
  const [showEyeOverlay, setShowEyeOverlay] = useState<boolean>(true);
  const [bookCalibration, setBookCalibration] = useState<BookGazeCalibration | null>(() => {
    try {
      const raw = localStorage.getItem(calibrationStorageKey);
      if (raw) return JSON.parse(raw) as BookGazeCalibration;
    } catch {
      // Ignore
    }
    return null;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        audioPrefsKey,
        JSON.stringify({
          voiceEnabled,
          alertVolumePct,
          breakChimesEnabled,
          cameraShareEnabled,
          bookFocusMode,
          requireBookInView,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [voiceEnabled, alertVolumePct, breakChimesEnabled, cameraShareEnabled, bookFocusMode, requireBookInView]);

  useEffect(() => {
    try {
      if (bookCalibration) {
        localStorage.setItem(calibrationStorageKey, JSON.stringify(bookCalibration));
      } else {
        localStorage.removeItem(calibrationStorageKey);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [bookCalibration, calibrationStorageKey]);

  const [cameraRunning, setCameraRunning] = useState<boolean>(false);
  const [cameraStarting, setCameraStarting] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [engineLabel, setEngineLabel] = useState<'mediapipe' | 'motion-fallback' | 'initializing'>('initializing');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveAlertBanner, setLiveAlertBanner] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  const cameraStartingRef = useRef<boolean>(false);
  const engineLabelRef = useRef<'mediapipe' | 'motion-fallback' | 'initializing'>(engineLabel);
  engineLabelRef.current = engineLabel;

  const [liveAnalysis, setLiveAnalysis] = useState<FrameAnalysisResult>({
    engineMode: 'motion-fallback',
    objectDetectorReady: false,
    facePresent: false,
    eyeOpennessPct: 0,
    headAligned: false,
    bookDetected: false,
    bookConfidencePct: 0,
    phoneDetected: false,
    detectedBoxes: [],
    lookingAtBook: false,
    bookFocusPct: 0,
    gazeTarget: 'idle',
    gazeX: 0,
    gazeY: 0,
    yawSigned: 0,
    pitchRatio: 0.56,
    state: 'idle',
    stateReason: 'Tap "Start Focus Camera" to begin live eye & book tracking.',
  });

  // Counters held in refs for accurate 125ms tick logic
  const drowsyStreakTicks = useRef<number>(0);
  const awayStreakTicks = useRef<number>(0);
  const drowsyAlertFiredForStreak = useRef<boolean>(false);
  const awayAlertFiredForStreak = useRef<boolean>(false);
  const lastNudgeMs = useRef<number>(0);
  const subTickCounter = useRef<number>(0);
  const lastBeaconStateRef = useRef<string>('idle');
  const lastBeaconSentMs = useRef<number>(0);
  const lastScheduleSyncMs = useRef<number>(0);
  const lastCountdownCueRef = useRef<string>('');
  const liveAnalysisRef = useRef<FrameAnalysisResult>(liveAnalysis);
  liveAnalysisRef.current = liveAnalysis;
  const bookFocusModeRef = useRef<BookFocusMode>(bookFocusMode);
  bookFocusModeRef.current = bookFocusMode;
  const requireBookInViewRef = useRef<boolean>(requireBookInView);
  requireBookInViewRef.current = requireBookInView;
  const facingModeRef = useRef<'user' | 'environment'>(facingMode);
  facingModeRef.current = facingMode;
  const bookCalibrationRef = useRef<BookGazeCalibration | null>(bookCalibration);
  bookCalibrationRef.current = bookCalibration;
  const showEyeOverlayRef = useRef<boolean>(showEyeOverlay);
  showEyeOverlayRef.current = showEyeOverlay;

  const pushLiveEvent = (
    type: ParentLiveEvent['type'],
    title: string,
    detail: string,
    severity: ParentLiveEvent['severity']
  ) => {
    onLiveEvent?.({
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      type,
      title,
      detail,
      severity,
    });
  };

  // Sync schedule lines immediately on initial load / structural changes and throttle during live ticks
  useEffect(() => {
    if (!onScheduleLinesChange) return;
    const now = Date.now();
    const hasCompletedOrPausedChange = now - lastScheduleSyncMs.current >= 1800;
    if (!cameraRunning || paused || hasCompletedOrPausedChange) {
      lastScheduleSyncMs.current = now;
      onScheduleLinesChange(scheduleLines);
    }
  }, [scheduleLines, cameraRunning, paused, onScheduleLinesChange]);

  const emitBeacon = (
    nextState: LiveStudyBeacon['state'],
    reason: string,
    eyePct: number,
    force = false,
    cameraActiveOverride?: boolean
  ) => {
    if (!onBeaconChange) return;
    const now = Date.now();
    const cur = activeLineRef.current;
    const latest = liveAnalysisRef.current;
    const changeKey = `${nextState}:${latest.gazeTarget}:${latest.bookDetected}`;
    const stateChanged = lastBeaconStateRef.current !== changeKey;
    if (!force && !stateChanged && now - lastBeaconSentMs.current < 2000) {
      return;
    }
    lastBeaconStateRef.current = changeKey;
    lastBeaconSentMs.current = now;
    onBeaconChange({
      state: nextState,
      stateReason: reason,
      eyeOpennessPct: eyePct,
      lookingAtBook: latest.lookingAtBook,
      bookDetected: latest.bookDetected,
      bookFocusPct: latest.bookFocusPct,
      gazeTarget: latest.gazeTarget,
      bookFocusMode: bookFocusModeRef.current,
      activeSubject: cur?.subject || 'General Study',
      activeChapter: cur?.focusGoal || 'Active Schedule Block',
      scheduleStepLabel: cur ? `Line ${cur.order} of ${scheduleLinesRef.current.length}` : 'Study Desk',
      sessionFocusedSec: cur?.focusedSec || 0,
      sessionElapsedSec: cur?.elapsedSec || 0,
      drowsyAlerts: cur?.drowsyAlerts || 0,
      distractionAlerts: cur?.distractionAlerts || 0,
      breakRemainingSec,
      cameraActive: cameraActiveOverride ?? (cameraRunning && !paused && !inBreak),
      cameraShareEnabled,
      updatedAt: new Date().toISOString(),
    });
  };

  const stopCamera = (emitEvent = true) => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraRunning(false);
    setPaused(false);
    onLiveFrame?.({
      dataUrl: '',
      capturedAt: new Date().toISOString(),
      cameraActive: false,
      cameraShareEnabled,
    });
    emitBeacon('idle', 'Focus Camera stopped or on standby.', 0, true, false);
    if (emitEvent) {
      pushLiveEvent(
        'camera_toggle',
        'Focus Camera Turned Off',
        `Student stopped live camera monitoring on ${activeLineRef.current?.subject || 'Study Desk'}.`,
        'info'
      );
    }
  };

  useEffect(() => {
    return () => {
      stopCamera(false);
      engineRef.current?.dispose();
    };
  }, []);

  // Live Camera Snapshot Relay to Parent Portal (~750ms FPS crisp 480x360 JPEG)
  useEffect(() => {
    if (!onLiveFrame) return;

    if (!cameraRunning || paused || inBreak || !cameraShareEnabled) {
      onLiveFrame({
        dataUrl: '',
        capturedAt: new Date().toISOString(),
        cameraActive: cameraRunning && !paused && !inBreak,
        cameraShareEnabled,
        beacon: {
          state: inBreak ? 'break' : paused ? 'idle' : liveAnalysisRef.current.state,
          cameraActive: cameraRunning && !paused && !inBreak,
          cameraShareEnabled,
          breakRemainingSec: breakRemainingSecRef.current,
        },
      });
      return;
    }

    const captureAndSendFrame = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;

      if (!snapshotCanvasRef.current) {
        snapshotCanvasRef.current = document.createElement('canvas');
      }
      const canvas = snapshotCanvasRef.current;
      const srcW = video.videoWidth || 640;
      const srcH = video.videoHeight || 480;
      const targetW = 480;
      const targetH = Math.max(220, Math.min(640, Math.round(targetW * (srcH / Math.max(1, srcW)))));
      if (canvas.width !== targetW) canvas.width = targetW;
      if (canvas.height !== targetH) canvas.height = targetH;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      if (facingMode === 'user') {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, targetW, targetH);
      ctx.restore();

      const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
      const cur = activeLineRef.current;
      const analysis = liveAnalysisRef.current;

      onLiveFrame({
        dataUrl,
        capturedAt: new Date().toISOString(),
        cameraActive: true,
        cameraShareEnabled: true,
        beacon: {
          state: analysis.state,
          stateReason: analysis.stateReason,
          eyeOpennessPct: analysis.eyeOpennessPct,
          lookingAtBook: analysis.lookingAtBook,
          bookDetected: analysis.bookDetected,
          bookFocusPct: analysis.bookFocusPct,
          gazeTarget: analysis.gazeTarget,
          bookFocusMode: bookFocusModeRef.current,
          activeSubject: cur?.subject || 'General Study',
          activeChapter: cur?.focusGoal || 'Active Schedule Block',
          scheduleStepLabel: cur ? `Line ${cur.order} of ${scheduleLinesRef.current.length}` : 'Study Desk',
          sessionFocusedSec: cur?.focusedSec || 0,
          sessionElapsedSec: cur?.elapsedSec || 0,
          drowsyAlerts: cur?.drowsyAlerts || 0,
          distractionAlerts: cur?.distractionAlerts || 0,
          breakRemainingSec: breakRemainingSecRef.current,
          cameraActive: true,
          cameraShareEnabled: true,
        },
      });
    };

    captureAndSendFrame();
    const timer = window.setInterval(captureAndSendFrame, 750);
    return () => window.clearInterval(timer);
  }, [cameraRunning, paused, inBreak, cameraShareEnabled, facingMode, onLiveFrame, scheduleLines.length]);

  // Break countdown ticker with optional gentle countdown chimes
  useEffect(() => {
    if (!inBreak) return;
    const timer = window.setInterval(() => {
      setBreakRemainingSec((prev) => {
        if (breakChimesEnabled && (prev === 61 || prev === 4 || prev === 3 || prev === 2)) {
          playGentleCountdownChime(alertVolumePct, prev <= 4);
        }
        if (prev <= 1) {
          playFocusNudge(
            'distracted',
            voiceEnabled,
            activeLineRef.current.durationMinutes,
            activeLineRef.current.breakMinutes,
            alertVolumePct
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [inBreak, voiceEnabled, alertVolumePct, breakChimesEnabled]);

  const completeLineAndAdvance = (idx: number, autoTriggered = false) => {
    const linesSnapshot = scheduleLinesRef.current;
    const line = linesSnapshot[idx];
    if (!line) return;

    const effectiveSec = Math.max(10, line.elapsedSec);
    const ratio = (line.focusedSec / effectiveSec) * 100;
    const score = Math.round(
      Math.max(10, Math.min(100, ratio - line.drowsyAlerts * 4 - line.distractionAlerts * 3))
    );

    onSaveSession({
      id: `ses_${Date.now()}`,
      timestamp: new Date().toISOString(),
      subject: line.subject,
      durationSec: effectiveSec,
      focusedSec: Math.min(effectiveSec, line.focusedSec),
      drowsyAlerts: line.drowsyAlerts,
      distractionAlerts: line.distractionAlerts,
      engagementScore: score,
      notes: `Schedule Line ${line.order} (${autoTriggered ? 'Auto-completed' : 'Completed'})`,
    });

    const nextIdx = linesSnapshot.findIndex((l, i) => i > idx && l.status !== 'completed');
    const updatedLines = linesSnapshot.map((item, i) => {
      if (i === idx) return { ...item, status: 'completed' as const };
      if (i === nextIdx) return { ...item, status: 'in_progress' as const };
      return item;
    });
    scheduleLinesRef.current = updatedLines;
    setScheduleLines(updatedLines);
    onScheduleLinesChange?.(updatedLines);
    onSyncBlockCompleted?.(line.order, line.subject, true);

    pushLiveEvent(
      'block_completed',
      `Completed Line ${line.order}: ${line.subject}`,
      `${formatDuration(effectiveSec)} studied · ${score}% focus score.`,
      'good'
    );

    if (line.breakMinutes > 0 && nextIdx !== -1) {
      setBreakRemainingSec(line.breakMinutes * 60);
      playFocusNudge('break', voiceEnabled, 0, line.breakMinutes, alertVolumePct);
      emitBeacon(
        'break',
        `Scheduled ${line.breakMinutes}m break after completing ${line.subject}.`,
        0,
        true,
        false
      );
      pushLiveEvent(
        'break_started',
        `On ${line.breakMinutes}m Scheduled Break`,
        `Finished ${line.subject}. Next up: Line ${linesSnapshot[nextIdx].order} (${linesSnapshot[nextIdx].subject}).`,
        'info'
      );
      setSaveBanner(
        `Line ${line.order} (${line.subject}) complete! Enjoy your ${line.breakMinutes}-minute break before Line ${linesSnapshot[nextIdx].order}.`
      );
    } else {
      setSaveBanner(`Line ${line.order} (${line.subject}) completed and logged!`);
    }
  };

  const startCamera = async (requestedFacing: 'user' | 'environment' = facingMode) => {
    if (cameraStartingRef.current) return;
    cameraStartingRef.current = true;
    setCameraStarting(true);
    setCameraError(null);
    setSaveBanner(null);
    setLiveAlertBanner(null);
    stopCamera(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraStartingRef.current = false;
      setCameraStarting(false);
      setCameraError(
        'Camera API is unavailable in this browser context. Please open over HTTPS or allow camera access.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: requestedFacing,
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Show live video immediately while eye + book AI models warm up in the background
      setEngineLabel('initializing');
      setCameraRunning(true);
      setPaused(false);

      // Ensure an active line is marked in_progress
      if (activeLine && activeLine.status !== 'in_progress') {
        setScheduleLines((prev) =>
          prev.map((l, idx) =>
            idx === activeLineIndex ? { ...l, status: 'in_progress' } : l
          )
        );
      }
      emitBeacon(
        'idle',
        `Focus Camera started — calibrating eye & book tracking for ${activeLine?.subject || 'Study Block'}.`,
        0,
        true,
        true
      );
      pushLiveEvent(
        'study_start',
        `Started Studying ${activeLine?.subject || 'General Study'}`,
        `Focus Camera active on Line ${activeLine?.order || 1}.`,
        'good'
      );

      if (!engineRef.current) {
        engineRef.current = new StudyFocusVisionEngine();
      }
      const mode = await engineRef.current.init();
      setEngineLabel(mode);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Camera permission denied';
      setCameraError(
        `Unable to start camera (${msg}). Please allow camera permission in your browser settings and retry.`
      );
      stopCamera(false);
    } finally {
      cameraStartingRef.current = false;
      setCameraStarting(false);
    }
  };

  // Start/resume camera when requested directly by Parent notification or quick-switch control
  useEffect(() => {
    if (!autoStartTrigger) return;
    if (!cameraRunning) {
      void startCamera(facingMode);
    } else if (paused) {
      setPaused(false);
    }
    if (!cameraShareEnabled) {
      setCameraShareEnabled(true);
    }
  }, [autoStartTrigger]);

  const drawEyeReticleOverlay = (result: FrameAnalysisResult) => {
    const canvas = reticleCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const w = video.videoWidth || 480;
    const h = video.videoHeight || 360;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    if (!showEyeOverlayRef.current) return;

    // 1. Draw detected physical objects (Book / Phone / Screen)
    if (result.detectedBoxes && result.detectedBoxes.length > 0) {
      const mirrored = facingModeRef.current === 'user';
      for (const box of result.detectedBoxes) {
        const bx = box.x * w;
        const by = box.y * h;
        const bw = Math.max(18, box.width * w);
        const bh = Math.max(18, box.height * h);
        const pct = Math.round(box.score * 100);
        const isBook = box.label === 'book';
        const isPhone = box.label === 'cell phone';
        const color = isBook ? '#14b8a6' : isPhone ? '#f43f5e' : '#94a3b8';
        const tag = isBook ? `Book ${pct}%` : isPhone ? `Phone ${pct}%` : `Screen ${pct}%`;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = isBook ? 2.2 : 1.8;
        if (!isBook && !isPhone) ctx.setLineDash([5, 4]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);

        ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const textW = ctx.measureText(tag).width + 10;
        const labelTop = by >= 20 ? by - 18 : by + 2;

        if (mirrored) {
          ctx.translate(bx + bw, labelTop);
          ctx.scale(-1, 1);
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, textW, 18);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(tag, 5, 13);
        } else {
          ctx.fillStyle = color;
          ctx.fillRect(bx, labelTop, textW, 18);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(tag, bx + 5, labelTop + 13);
        }
        ctx.restore();
      }
    }

    if (!result.facePresent || !result.overlay) return;

    const {
      leftIris,
      rightIris,
      leftEyeCenter,
      rightEyeCenter,
      leftEyeRadiusX,
      leftEyeRadiusY,
      rightEyeRadiusX,
      rightEyeRadiusY,
    } = result.overlay;

    const strokeColor =
      result.state === 'focused'
        ? '#14b8a6'
        : result.state === 'drowsy'
        ? '#f59e0b'
        : '#f43f5e';

    const drawEye = (
      iris: { x: number; y: number },
      center: { x: number; y: number },
      rxNorm: number,
      ryNorm: number
    ) => {
      const cx = center.x * w;
      const cy = center.y * h;
      const rx = Math.max(10, rxNorm * w);
      const ry = Math.max(6, ryNorm * h);

      // Subtle outer eye socket ring
      ctx.save();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Exact tracked iris ring & center dot
      const ix = iris.x * w;
      const iy = iris.y * h;
      const irisR = Math.max(4.5, rx * 0.34);
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.arc(ix, iy, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Gaze vector displacement hairline from eye socket center to iris
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ix, iy);
      ctx.stroke();
      ctx.restore();
    };

    drawEye(leftIris, leftEyeCenter, leftEyeRadiusX, leftEyeRadiusY);
    drawEye(rightIris, rightEyeCenter, rightEyeRadiusX, rightEyeRadiusY);
  };

  // Clear eye overlay whenever camera stops or pauses
  useEffect(() => {
    if (!cameraRunning || paused || inBreak || !showEyeOverlay) {
      const canvas = reticleCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [cameraRunning, paused, inBreak, showEyeOverlay]);

  // Main 125ms (8 Hz) Smooth Iris + Book-Focus Vision Tick
  useEffect(() => {
    if (!cameraRunning || paused || inBreak) {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    const tickMs = 125;
    const ticksPerSec = 8;
    const drowsyTicksThreshold = Math.max(6, Math.round((drowsyLimitSec * 1000) / tickMs));
    const awayTicksThreshold = Math.max(12, Math.round((awayLimitSec * 1000) / tickMs));

    intervalRef.current = window.setInterval(() => {
      const video = videoRef.current;
      const engine = engineRef.current;
      if (!video || !engine) return;

      const result = engine.analyzeVideoFrame(video, performance.now(), {
        bookFocusMode: bookFocusModeRef.current,
        calibration: bookCalibrationRef.current,
        requireBookInView: requireBookInViewRef.current,
      });
      if (engineLabelRef.current !== 'initializing' && result.engineMode !== engineLabelRef.current) {
        setEngineLabel(result.engineMode);
      }
      liveAnalysisRef.current = result;
      setLiveAnalysis(result);
      drawEyeReticleOverlay(result);
      emitBeacon(result.state, result.stateReason, result.eyeOpennessPct);

      const curLine = activeLineRef.current;
      const targetSec = curLine.durationMinutes * 60;
      const remainingMins = Math.max(1, Math.ceil((targetSec - curLine.elapsedSec) / 60));

      subTickCounter.current = (subTickCounter.current + 1) % ticksPerSec;
      if (subTickCounter.current === 0) {
        setScheduleLines((prev) =>
          prev.map((item, idx) => {
            if (idx !== activeLineIndex || item.status === 'completed') return item;
            return {
              ...item,
              status: 'in_progress',
              elapsedSec: item.elapsedSec + 1,
              focusedSec: result.state === 'focused' ? item.focusedSec + 1 : item.focusedSec,
            };
          })
        );

        const nextRemainingSec = Math.max(0, targetSec - (curLine.elapsedSec + 1));
        if (breakChimesEnabled && curLine.status !== 'completed') {
          const triggerMin =
            curLine.durationMinutes >= 8 && nextRemainingSec === 300
              ? 5
              : curLine.durationMinutes >= 3 && nextRemainingSec === 60
              ? 1
              : 0;
          if (triggerMin > 0) {
            const cueKey = `${curLine.order}_${triggerMin}`;
            if (lastCountdownCueRef.current !== cueKey) {
              lastCountdownCueRef.current = cueKey;
              playFocusNudge(
                'countdown',
                voiceEnabled,
                triggerMin,
                curLine.breakMinutes || 10,
                alertVolumePct
              );
            }
          }
        }

        if (curLine.elapsedSec + 1 >= targetSec && curLine.status !== 'completed') {
          completeLineAndAdvance(activeLineIndex, true);
        }
      }

      if (result.state === 'drowsy') {
        drowsyStreakTicks.current += 1;
        awayStreakTicks.current = 0;
        awayAlertFiredForStreak.current = false;

        if (
          drowsyStreakTicks.current >= drowsyTicksThreshold &&
          !drowsyAlertFiredForStreak.current
        ) {
          drowsyAlertFiredForStreak.current = true;
          setScheduleLines((prev) =>
            prev.map((item, idx) =>
              idx === activeLineIndex
                ? { ...item, drowsyAlerts: item.drowsyAlerts + 1 }
                : item
            )
          );
          setLiveAlertBanner(
            `Drowsiness Alert: Open your eyes and look back at your book for ${remainingMins} more minutes before your ${curLine.breakMinutes || 10}-minute break.`
          );
          pushLiveEvent(
            'drowsy',
            `Sleepy / Eyes Closing Alert (${curLine.subject})`,
            `Prolonged eye closure detected (~${drowsyLimitSec.toFixed(1)}s) during Line ${curLine.order}.`,
            'warn'
          );
          const now = Date.now();
          if (now - lastNudgeMs.current > 6500) {
            lastNudgeMs.current = now;
            playFocusNudge(
              'drowsy',
              voiceEnabled,
              remainingMins,
              curLine.breakMinutes || 10,
              alertVolumePct
            );
          }
        }
      } else if (result.state === 'distracted' || result.state === 'away') {
        awayStreakTicks.current += 1;
        drowsyStreakTicks.current = 0;
        drowsyAlertFiredForStreak.current = false;

        if (
          awayStreakTicks.current >= awayTicksThreshold &&
          !awayAlertFiredForStreak.current
        ) {
          awayAlertFiredForStreak.current = true;
          setScheduleLines((prev) =>
            prev.map((item, idx) =>
              idx === activeLineIndex
                ? { ...item, distractionAlerts: item.distractionAlerts + 1 }
                : item
            )
          );
          const isNoBook = result.gazeTarget === 'no_book_visible';
          const isPhone = result.gazeTarget === 'phone_detected';
          const isOffBookLook = result.gazeTarget === 'looking_at_camera_or_up';
          setLiveAlertBanner(
            isPhone
              ? `Phone Detected: Put your cell phone away and open your book (${remainingMins}m left).`
              : isNoBook
              ? `No Book Detected: Hold or place your open book in camera view to mark active reading (${remainingMins}m left).`
              : isOffBookLook
              ? `Look at Your Book! Eyes were fixed on the camera/room instead of your study material (${remainingMins}m left).`
              : `Distraction Alert: Return your gaze to your book! Only ${remainingMins} minutes remain in Line ${curLine.order}.`
          );
          pushLiveEvent(
            result.state === 'away' ? 'away' : 'distracted',
            result.state === 'away'
              ? `Away from Desk (${curLine.subject})`
              : isPhone
              ? `Phone Detected on Desk (${curLine.subject})`
              : isNoBook
              ? `No Book Visible in Camera (${curLine.subject})`
              : isOffBookLook
              ? `Not Looking at Book (${curLine.subject})`
              : `Looking Sideways Away from Book (${curLine.subject})`,
            `${result.stateReason} during Line ${curLine.order}.`,
            'alert'
          );
          const now = Date.now();
          if (now - lastNudgeMs.current > 7500) {
            lastNudgeMs.current = now;
            playFocusNudge(
              isNoBook ? 'no_book' : isOffBookLook ? 'off_book' : 'distracted',
              voiceEnabled,
              remainingMins,
              curLine.breakMinutes || 10,
              alertVolumePct
            );
          }
        }
      } else {
        drowsyStreakTicks.current = 0;
        awayStreakTicks.current = 0;
        drowsyAlertFiredForStreak.current = false;
        awayAlertFiredForStreak.current = false;
        if (result.state === 'focused') {
          setLiveAlertBanner(null);
        }
      }
    }, tickMs);

    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [
    cameraRunning,
    paused,
    inBreak,
    activeLineIndex,
    drowsyLimitSec,
    awayLimitSec,
    voiceEnabled,
    alertVolumePct,
    breakChimesEnabled,
  ]);

  const handleCalibrateBookSpot = () => {
    if (!cameraRunning || !liveAnalysisRef.current.facePresent) {
      setCameraError('Keep your face visible in the camera while looking at your book, then tap Calibrate Book Spot.');
      return;
    }
    const snap = liveAnalysisRef.current;
    setBookCalibration({
      gazeX: snap.gazeX,
      gazeY: snap.gazeY,
      yawSigned: snap.yawSigned,
      pitchRatio: snap.pitchRatio,
      capturedAt: new Date().toISOString(),
    });
    setCameraError(null);
    setLiveAlertBanner(null);
    setSaveBanner('Book gaze position calibrated! Focus Camera will verify you stay locked onto this book angle.');
  };

  const activeTargetSec = activeLine ? activeLine.durationMinutes * 60 : 2400;
  const activeRemainingSec = Math.max(0, activeTargetSec - (activeLine?.elapsedSec || 0));
  const activeProgressPct = Math.min(100, Math.round(((activeLine?.elapsedSec || 0) / Math.max(1, activeTargetSec)) * 100));

  const liveEngagementScore = (() => {
    if (!activeLine || activeLine.elapsedSec === 0) return 100;
    const baseRatio = (activeLine.focusedSec / activeLine.elapsedSec) * 100;
    const penalty = activeLine.drowsyAlerts * 4 + activeLine.distractionAlerts * 3;
    return Math.round(Math.max(10, Math.min(100, baseRatio - penalty)));
  })();

  const completedLinesCount = scheduleLines.filter((l) => l.status === 'completed').length;

  const handleSaveManualSession = () => {
    if (!activeLine) return;
    const effectiveSec = Math.max(10, activeLine.elapsedSec);
    onSaveSession({
      id: `ses_${Date.now()}`,
      timestamp: new Date().toISOString(),
      subject: activeLine.subject,
      durationSec: effectiveSec,
      focusedSec: Math.min(effectiveSec, activeLine.focusedSec),
      drowsyAlerts: activeLine.drowsyAlerts,
      distractionAlerts: activeLine.distractionAlerts,
      engagementScore: liveEngagementScore,
      notes:
        engineLabel === 'mediapipe'
          ? 'MediaPipe face & eye-closure tracking'
          : 'Motion & presence tracking',
    });
    setSaveBanner(
      `Saved ${formatDuration(effectiveSec)} for ${activeLine.subject} (${liveEngagementScore}% engagement).`
    );
  };

  const handleResetSchedule = () => {
    const fresh = buildInitialLines(profile, customScheduleBlocks);
    setScheduleLines(fresh);
    setBreakRemainingSec(0);
    setLiveAlertBanner(null);
    setSaveBanner('Today’s line-by-line schedule reset to Line 1.');
  };

  const stateStyleMap: Record<FocusState, { bg: string; text: string; label: string }> = {
    idle: { bg: 'bg-slate-800/85', text: 'text-slate-100', label: 'Standby' },
    focused: { bg: 'bg-teal-700/90', text: 'text-white', label: 'Reading Book' },
    drowsy: { bg: 'bg-amber-600/95', text: 'text-white', label: 'Sleepy / Eyes Closing' },
    distracted: {
      bg: 'bg-rose-700/95',
      text: 'text-white',
      label:
        liveAnalysis.gazeTarget === 'no_book_visible'
          ? 'No Book Visible'
          : liveAnalysis.gazeTarget === 'phone_detected'
          ? 'Phone Detected'
          : liveAnalysis.gazeTarget === 'looking_at_camera_or_up'
          ? 'Not Looking at Book'
          : 'Looking Away from Book',
    },
    away: { bg: 'bg-rose-800/95', text: 'text-white', label: 'Away from Desk' },
  };
  const badge = stateStyleMap[liveAnalysis.state];

  return (
    <div className="space-y-6">
      {/* Active Break Banner */}
      {inBreak && (
        <div className="p-4 bg-teal-50 border border-teal-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Coffee className="w-5 h-5 text-teal-700 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-teal-950">
                Scheduled Break Active — {formatDuration(breakRemainingSec)} remaining
              </div>
              <p className="text-xs text-teal-800">
                Hydrate and rest your eyes, then begin Line {activeLine?.order}: {activeLine?.subject} when the break ends.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBreakRemainingSec(0)}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Skip Break &amp; Resume Next Line</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Camera Feed + Active Block Progress */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                Precision Eye Tracker &amp; Book Gaze Monitor
              </h3>
              <p className="text-xs text-slate-500">
                Line {activeLine?.order || 1} of {scheduleLines.length}: <span className="font-semibold text-slate-800">{activeLine?.subject}</span> · {formatDuration(activeRemainingSec)} left before {activeLine?.breakMinutes || 10}m break
              </p>
            </div>
            <div className="text-xs font-mono text-slate-600 tabular-nums">
              {cameraRunning
                ? engineLabel === 'initializing'
                  ? 'Loading Eye & Book AI...'
                  : engineLabel === 'mediapipe'
                  ? liveAnalysis.objectDetectorReady
                    ? '478-Pt Iris + Book AI'
                    : '478-Pt Eye AI'
                  : 'Presence Vision'
                : 'Camera Off'}
            </div>
          </div>

          {/* Book Tracking Mode Selector & One-Tap Book Spot Calibration */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/75 rounded-lg">
              <button
                type="button"
                onClick={() => setBookFocusMode('book_desk')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  bookFocusMode === 'book_desk'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Physical Book on Desk</span>
              </button>
              <button
                type="button"
                onClick={() => setBookFocusMode('screen_hybrid')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  bookFocusMode === 'screen_hybrid'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Screen / Hybrid Notes</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {bookFocusMode === 'book_desk' && (
                <button
                  type="button"
                  onClick={() => setRequireBookInView((v) => !v)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    requireBookInView
                      ? 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                  title="When ON, Focus Camera requires a real physical book to be visible in view before marking Reading Book"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>Require Book Visible: {requireBookInView ? 'ON' : 'OFF'}</span>
                </button>
              )}
              {cameraRunning && (
                <button
                  type="button"
                  onClick={handleCalibrateBookSpot}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  title="Look directly at your open book and click to lock your desk reading angle"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{bookCalibration ? 'Re-Calibrate Book' : 'Calibrate Book Spot'}</span>
                </button>
              )}
              {bookCalibration && (
                <button
                  type="button"
                  onClick={() => {
                    setBookCalibration(null);
                    setSaveBanner('Book spot calibration cleared — using automatic downward book detection.');
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap"
                >
                  Clear Lock
                </button>
              )}
            </div>
          </div>

          {/* Live Line Progress Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-mono tabular-nums text-slate-600">
              <span>Line {activeLine?.order}: {formatDuration(activeLine?.elapsedSec || 0)} done</span>
              <span>Target: {activeLine?.durationMinutes || 40}:00 ({activeProgressPct}%)</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-700 rounded-full transition-all"
                style={{ width: `${activeProgressPct}%` }}
              />
            </div>
          </div>

          <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-lg overflow-hidden border border-slate-200">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
            />
            <canvas
              ref={reticleCanvasRef}
              className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
                facingMode === 'user' ? 'scale-x-[-1]' : ''
              }`}
            />

            {!cameraRunning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900/95 text-slate-100">
                <Camera className="w-10 h-10 text-slate-400 mb-3" />
                <p className="text-sm font-medium text-white max-w-md">
                  Start the Focus Camera to track both irises precisely and verify that your eyes stay locked on your book rather than drifting toward the camera, ceiling, or sides.
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  {cameraShareEnabled
                    ? 'Parent Live Camera View is ON: paired parents see live study frames & book gaze status.'
                    : 'Private on-device vision: live video stays on this device (only focus stats sync to Parent Portal).'}
                </p>
              </div>
            )}

            {cameraRunning && (
              <>
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
                  <div
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 ${
                      liveAnalysis.lookingAtBook
                        ? 'bg-teal-700/90 text-white'
                        : 'bg-rose-700/90 text-white'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {liveAnalysis.lookingAtBook
                        ? liveAnalysis.bookDetected
                          ? `Book Confirmed (${liveAnalysis.bookConfidencePct}%) · Reading ${liveAnalysis.bookFocusPct}%`
                          : `Looking at Book · ${liveAnalysis.bookFocusPct}%`
                        : liveAnalysis.gazeTarget === 'no_book_visible'
                        ? 'No Book Visible — Hold Book in View'
                        : liveAnalysis.gazeTarget === 'phone_detected'
                        ? 'Phone Detected — Put Phone Away'
                        : liveAnalysis.gazeTarget === 'eyes_closed'
                        ? 'Eyes Closing — Stay Awake'
                        : 'Off Book — Look at Your Book'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEyeOverlay((v) => !v)}
                    className="pointer-events-auto min-h-[28px] px-2.5 py-1 rounded-md bg-black/70 hover:bg-black/85 text-white text-[11px] font-mono"
                  >
                    {showEyeOverlay ? 'Eye Reticle ON' : 'Eye Reticle OFF'}
                  </button>
                </div>

                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex flex-wrap items-end justify-between gap-2 pointer-events-none">
                  <div className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 ${badge.bg} ${badge.text}`}>
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>{badge.label}</span>
                  </div>
                  <div className="text-xs font-mono text-white tabular-nums bg-black/70 px-2.5 py-1 rounded">
                    Book: {liveAnalysis.bookDetected ? `Yes (${liveAnalysis.bookConfidencePct}%)` : 'No'} · Eyes: {liveAnalysis.eyeOpennessPct}%
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Real-Time Eye & Book Gaze Telemetry Row */}
          {cameraRunning && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500">Physical Book</div>
                <div
                  className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                    liveAnalysis.bookDetected
                      ? 'text-teal-700'
                      : engineLabel === 'initializing'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                  }`}
                >
                  {liveAnalysis.bookDetected
                    ? `Detected (${liveAnalysis.bookConfidencePct}%)`
                    : engineLabel === 'initializing'
                    ? 'Loading AI...'
                    : liveAnalysis.objectDetectorReady
                    ? 'Not Visible'
                    : 'Model Offline'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500">Book Gaze Lock</div>
                <div
                  className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
                    liveAnalysis.lookingAtBook ? 'text-teal-700' : 'text-rose-700'
                  }`}
                >
                  {liveAnalysis.lookingAtBook ? `On Book (${liveAnalysis.bookFocusPct}%)` : 'Off Book'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500">Eye Openness</div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {liveAnalysis.eyeOpennessPct}%
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-[11px] text-slate-500">Vertical Gaze Angle</div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {liveAnalysis.gazeY >= 0.15
                    ? 'Down (Desk)'
                    : liveAnalysis.gazeY <= -0.15
                    ? 'Up / Room'
                    : 'Camera Level'}
                </div>
              </div>
            </div>
          )}

          {liveAlertBanner && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-950 font-medium flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
              <span>{liveAlertBanner}</span>
            </div>
          )}

          <p className="text-xs text-slate-600">
            <span className="font-medium text-slate-800">Live Eye Observation:</span>{' '}
            {liveAnalysis.stateReason}
          </p>

          {cameraError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{cameraError}</span>
            </div>
          )}

          {saveBanner && (
            <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-600 mt-0.5" />
                <span>{saveBanner}</span>
              </div>
              {onLaunchTeacherQa && activeLine && (
                <button
                  type="button"
                  onClick={() => onLaunchTeacherQa(activeLine.subject)}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap"
                >
                  Verify Learning with AI Teacher
                </button>
              )}
            </div>
          )}

          {/* Thumb-friendly ≥44px touch targets */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {!cameraRunning ? (
              <button
                type="button"
                disabled={cameraStarting}
                onClick={() => startCamera(facingMode)}
                className="col-span-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
              >
                <Camera className="w-4 h-4" />
                <span>{cameraStarting ? 'Starting Camera...' : 'Start Focus Camera'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const nextP = !paused;
                    setPaused(nextP);
                    setScheduleLines((prev) =>
                      prev.map((item, idx) =>
                        idx === activeLineIndex
                          ? { ...item, status: nextP ? 'paused' : 'in_progress' }
                          : item
                      )
                    );
                  }}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  <span>{paused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => stopCamera(true)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>Stop</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                const next = facingMode === 'user' ? 'environment' : 'user';
                setFacingMode(next);
                if (cameraRunning) startCamera(next);
              }}
              className="min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{facingMode === 'user' ? 'Front Cam' : 'Rear Cam'}</span>
            </button>

            <button
              type="button"
              onClick={() => completeLineAndAdvance(activeLineIndex, false)}
              disabled={!activeLine || activeLine.status === 'completed'}
              className="min-h-[44px] px-3 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-45 text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Complete Line</span>
            </button>
          </div>
        </div>

        {/* Right: Live Line-by-Line Schedule Tracker + Alert Settings */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-blue-700" />
                <h4 className="text-base font-semibold text-slate-900">
                  Live Line-by-Line Schedule ({completedLinesCount}/{scheduleLines.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={handleResetSchedule}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {scheduleLines.map((line, idx) => {
                const isActive = idx === activeLineIndex && line.status !== 'completed';
                const pct = Math.min(
                  100,
                  Math.round((line.elapsedSec / Math.max(1, line.durationMinutes * 60)) * 100)
                );
                return (
                  <div
                    key={line.order}
                    className={`py-2.5 px-2.5 rounded-lg transition-colors ${
                      isActive ? 'bg-blue-50/80' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          if (line.status === 'completed') return;
                          setScheduleLines((prev) =>
                            prev.map((item, i) => {
                              if (i === idx) return { ...item, status: 'in_progress' };
                              if (item.status === 'in_progress') return { ...item, status: 'pending' };
                              return item;
                            })
                          );
                        }}
                        className="text-left font-semibold text-slate-900 hover:text-blue-700 truncate flex-1"
                      >
                        {line.status === 'completed'
                          ? 'Done · '
                          : isActive
                          ? 'Live · '
                          : ''}
                        {line.order}. {line.subject}
                      </button>

                      <span className="font-mono tabular-nums text-slate-600 shrink-0">
                        {formatDuration(line.elapsedSec)} / {line.durationMinutes}m
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-500">
                      <span className="truncate">{line.focusGoal}</span>
                      <span
                        className={`font-medium shrink-0 ${
                          line.status === 'completed'
                            ? 'text-teal-700'
                            : line.status === 'in_progress'
                            ? 'text-blue-700'
                            : line.status === 'paused'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {line.status === 'completed'
                          ? 'Completed'
                          : line.status === 'in_progress'
                          ? 'Running'
                          : line.status === 'paused'
                          ? 'Paused'
                          : 'Pending'}
                      </span>
                    </div>

                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                      <div
                        className={`h-full rounded-full ${
                          line.status === 'completed' ? 'bg-teal-600' : 'bg-blue-700'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSaveManualSession}
              disabled={!activeLine || activeLine.elapsedSec < 5}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-45 text-xs font-medium text-slate-800 flex items-center justify-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Current Line Progress</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
            <h4 className="text-sm font-semibold text-slate-900">
              Sleep / Laziness Alert &amp; Chime Settings
            </h4>

            <div>
              <div className="flex justify-between text-xs text-slate-700 mb-1">
                <span>Sleep / eye-closure beep after</span>
                <span className="font-mono tabular-nums font-medium">{drowsyLimitSec.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={1.5}
                max={6.0}
                step={0.5}
                value={drowsyLimitSec}
                onChange={(e) => setDrowsyLimitSec(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-700 mb-1">
                <span>Away / laziness beep after</span>
                <span className="font-mono tabular-nums font-medium">{awayLimitSec.toFixed(0)}s</span>
              </div>
              <input
                type="range"
                min={4}
                max={20}
                step={1}
                value={awayLimitSec}
                onChange={(e) => setAwayLimitSec(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-700 mb-1">
                <span>Sleepy / Drowsy Alert Sound Volume</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      playFocusNudge(
                        'drowsy',
                        false,
                        activeLine?.durationMinutes || 20,
                        activeLine?.breakMinutes || 10,
                        alertVolumePct
                      )
                    }
                    className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                  >
                    Test Sound
                  </button>
                  <span className="font-mono tabular-nums font-medium">{alertVolumePct}%</span>
                </div>
              </div>
              <input
                type="range"
                aria-label="Sleepy and drowsy alert sound volume"
                min={0}
                max={100}
                step={5}
                value={alertVolumePct}
                onChange={(e) => setAlertVolumePct(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const nextVal = !breakChimesEnabled;
                setBreakChimesEnabled(nextVal);
                if (nextVal) {
                  playGentleCountdownChime(alertVolumePct, false);
                }
              }}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 text-left">
                {breakChimesEnabled ? (
                  <Bell className="w-4 h-4 text-blue-700 shrink-0" />
                ) : (
                  <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span>Gentle Study Break Countdown Chimes</span>
              </span>
              <span className="font-mono text-slate-600 shrink-0">
                {breakChimesEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 text-left">
                {voiceEnabled ? <Volume2 className="w-4 h-4 text-blue-700 shrink-0" /> : <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />}
                <span>Beep + English Voice Alerts (with Break Time)</span>
              </span>
              <span className="font-mono text-slate-600 shrink-0">{voiceEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCameraShareEnabled((prev) => {
                  const next = !prev;
                  emitBeacon(
                    cameraRunning && !paused ? liveAnalysis.state : 'idle',
                    liveAnalysis.stateReason,
                    liveAnalysis.eyeOpennessPct,
                    true,
                    cameraRunning && !paused && !inBreak
                  );
                  pushLiveEvent(
                    'camera_toggle',
                    next ? 'Parent Live Camera Enabled' : 'Parent Live Camera Paused',
                    next
                      ? 'Paired parents can now see live desk camera video & study progress.'
                      : 'Live camera preview hidden from Parent Portal; focus metrics still sync.',
                    'info'
                  );
                  return next;
                });
              }}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 text-left">
                {cameraShareEnabled ? <Video className="w-4 h-4 text-teal-700 shrink-0" /> : <VideoOff className="w-4 h-4 text-slate-400 shrink-0" />}
                <span>Stream Live Camera to Parent Portal</span>
              </span>
              <span className="font-mono text-slate-600 shrink-0">{cameraShareEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <p className="text-[11px] text-slate-500">
              {breakChimesEnabled
                ? 'Gentle countdown chimes play 5 min & 1 min before breaks, and softly before a break ends.'
                : 'Camera measures eye closure, posture, and study presence—never intelligence.'}
            </p>
          </div>
        </div>
      </div>

      {/* Logged Focus Sessions Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
        <h4 className="text-base font-semibold text-slate-900 mb-3">
          Logged Study Focus Sessions ({profile.focusSessions.length})
        </h4>
        {profile.focusSessions.length === 0 ? (
          <p className="text-sm text-slate-500">
            No focus sessions saved yet. Start the Focus Camera or click Complete Line to log a session.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 pr-4 font-medium">Subject</th>
                  <th className="py-2 pr-4 font-medium text-right">Duration</th>
                  <th className="py-2 pr-4 font-medium text-right">Focused</th>
                  <th className="py-2 pr-4 font-medium text-right">Sleep Alerts</th>
                  <th className="py-2 pr-4 font-medium text-right">Distractions</th>
                  <th className="py-2 font-medium text-right">Interest / Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums font-mono text-xs">
                {profile.focusSessions.map((ses) => (
                  <tr key={ses.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-sans text-slate-700">
                      {new Date(ses.timestamp).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 pr-4 font-sans font-medium text-slate-900">{ses.subject}</td>
                    <td className="py-2.5 pr-4 text-right text-slate-700">{formatDuration(ses.durationSec)}</td>
                    <td className="py-2.5 pr-4 text-right text-teal-700">{formatDuration(ses.focusedSec)}</td>
                    <td className="py-2.5 pr-4 text-right text-amber-700">{ses.drowsyAlerts}</td>
                    <td className="py-2.5 pr-4 text-right text-rose-700">{ses.distractionAlerts}</td>
                    <td className="py-2.5 text-right font-semibold text-slate-900">{ses.engagementScore}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
