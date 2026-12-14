import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpenCheck,
  Camera,
  CameraOff,
  CheckCircle2,
  Coffee,
  Download,
  Eye,
  HeartHandshake,
  Link2,
  ListChecks,
  Maximize2,
  MessageSquareHeart,
  Mic,
  Moon,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
  UserCheck,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import {
  ParentEncouragementNote,
  ParentLiveEvent,
  ParentVerdictReport,
  StudentProfile,
  buildStudyConsistencySnapshot,
} from '../lib/boards';
import {
  PairedChildDevice,
  ParentSyncSocket,
  ParentSyncedRoom,
  SocketConnectionStatus,
  fetchParentSyncedRoom,
  loadSavedParentDevices,
  pairParentDeviceWithCode,
  postCameraRequest,
  postParentEncouragementNote,
  publishParentSync,
  removePairedChildDevice,
  savePairedChildDevice,
} from '../lib/parentSync';
import { StudyConsistencyHeatmap } from './StudyConsistencyHeatmap';

interface ParentPortalViewProps {
  initialCode?: string;
  standaloneMode?: boolean;
  localProfiles?: StudentProfile[];
  onLoadSampleStudent?: () => void;
  onOpenStudentCamera?: (shareCode: string, autoStart?: boolean) => void;
  onPairedRoomChange?: (room: ParentSyncedRoom | null) => void;
}

function formatMinsSecs(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export const ParentPortalView: React.FC<ParentPortalViewProps> = ({
  initialCode = '',
  standaloneMode = false,
  localProfiles = [],
  onLoadSampleStudent,
  onOpenStudentCamera,
  onPairedRoomChange,
}) => {
  const [savedDevices, setSavedDevices] = useState<PairedChildDevice[]>(() =>
    loadSavedParentDevices()
  );
  const [codeInput, setCodeInput] = useState<string>(() =>
    (initialCode || loadSavedParentDevices()[0]?.shareCode || localProfiles[0]?.shareCode || '').toUpperCase()
  );
  const [connectedCode, setConnectedCode] = useState<string>(() => {
    const first = initialCode || loadSavedParentDevices()[0]?.shareCode || '';
    return first ? first.toUpperCase() : '';
  });
  const [room, setRoom] = useState<ParentSyncedRoom | null>(null);
  const [syncSource, setSyncSource] = useState<'live-ws' | 'live-server' | 'local-cache' | 'missing'>('missing');
  const [socketStatus, setSocketStatus] = useState<SocketConnectionStatus>('disconnected');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verdictLoading, setVerdictLoading] = useState<boolean>(false);
  const [verdictError, setVerdictError] = useState<string | null>(null);
  const [previewPaused, setPreviewPaused] = useState<boolean>(false);
  const [cameraTheaterOpen, setCameraTheaterOpen] = useState<boolean>(false);
  const [cameraRequestSending, setCameraRequestSending] = useState<boolean>(false);
  const [cameraRequestNotice, setCameraRequestNotice] = useState<string | null>(null);

  // Quick-action Parent Encouragement Messenger state
  const [senderLabel, setSenderLabel] = useState<string>('Parent');
  const [noteText, setNoteText] = useState<string>('');
  const [speakAloud, setSpeakAloud] = useState<boolean>(true);
  const [sendingNote, setSendingNote] = useState<boolean>(false);
  const [noteFeedback, setNoteFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSec, setRecordingSec] = useState<number>(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedDurationSec, setRecordedDurationSec] = useState<number>(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  const socketRef = useRef<ParentSyncSocket | null>(null);
  const roomRef = useRef<ParentSyncedRoom | null>(room);
  roomRef.current = room;
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);

  const refreshRoom = useCallback(async (targetCode: string, silent = false, usePairResolver = false) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    if (!silent) setLoading(true);
    setErrorMsg(null);
    const result = usePairResolver
      ? await pairParentDeviceWithCode(clean)
      : await fetchParentSyncedRoom(clean);
    if (result.room) {
      const canonicalCode = result.room.shareCode.toUpperCase();
      setRoom((prev) => ({
        ...result.room!,
        liveFrameDataUrl: result.room!.liveFrameDataUrl ?? prev?.liveFrameDataUrl,
        liveFrameUpdatedAt: result.room!.liveFrameUpdatedAt ?? prev?.liveFrameUpdatedAt,
        liveEvents:
          result.room!.liveEvents && result.room!.liveEvents.length > 0
            ? result.room!.liveEvents
            : prev?.liveEvents,
      }));
      setSyncSource(result.source);
      setConnectedCode(canonicalCode);
      setCodeInput(canonicalCode);
      setSavedDevices(savePairedChildDevice(result.room));
      onPairedRoomChange?.(result.room);
    } else if (!silent) {
      if (!roomRef.current || roomRef.current.shareCode !== clean) {
        setRoom(null);
        setSyncSource('missing');
        setErrorMsg(result.error || 'Code or PIN not found.');
        onPairedRoomChange?.(null);
      }
    }
    if (!silent) setLoading(false);
  }, [onPairedRoomChange]);

  useEffect(() => {
    const autoTarget = initialCode || loadSavedParentDevices()[0]?.shareCode || '';
    if (autoTarget) {
      refreshRoom(autoTarget, false, true);
    }
  }, [initialCode, refreshRoom]);

  // Real-time WebSocket pairing whenever connectedCode changes
  useEffect(() => {
    if (!connectedCode) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    const sock = new ParentSyncSocket();
    socketRef.current = sock;

    sock.connect(connectedCode, 'parent', {
      onStatusChange: (status) => {
        setSocketStatus(status);
        if (status === 'connected') {
          setSyncSource('live-ws');
        }
      },
      onInit: ({ room: initRoom, connectedParents, studentOnline }) => {
        if (initRoom) {
          setRoom({
            ...initRoom,
            connectedParents,
            studentOnline,
          });
          setSyncSource('live-ws');
          setErrorMsg(null);
        }
      },
      onRoomState: ({ room: nextRoom, connectedParents, studentOnline }) => {
        setRoom((prev) => {
          const cameraActive = nextRoom.beacon?.cameraActive;
          const cameraShareEnabled = nextRoom.beacon?.cameraShareEnabled !== false;
          const keepPrevFrame = cameraActive && cameraShareEnabled && !nextRoom.liveFrameDataUrl;
          return {
            ...nextRoom,
            liveFrameDataUrl:
              !cameraActive || !cameraShareEnabled
                ? undefined
                : nextRoom.liveFrameDataUrl || (keepPrevFrame ? prev?.liveFrameDataUrl : undefined),
            liveFrameUpdatedAt:
              !cameraActive || !cameraShareEnabled
                ? undefined
                : nextRoom.liveFrameUpdatedAt || (keepPrevFrame ? prev?.liveFrameUpdatedAt : undefined),
            liveEvents:
              nextRoom.liveEvents && nextRoom.liveEvents.length > 0
                ? nextRoom.liveEvents
                : prev?.liveEvents,
            connectedParents,
            studentOnline,
          };
        });
        setSyncSource('live-ws');
        setErrorMsg(null);
      },
      onLiveFrame: (frame) => {
        setRoom((prev) => {
          if (!prev) return prev;
          const canShow = frame.cameraActive && frame.cameraShareEnabled;
          return {
            ...prev,
            liveFrameDataUrl: canShow ? frame.dataUrl || prev.liveFrameDataUrl : undefined,
            liveFrameUpdatedAt: canShow
              ? frame.dataUrl
                ? frame.capturedAt
                : prev.liveFrameUpdatedAt
              : undefined,
            beacon: {
              ...prev.beacon,
              ...(frame.beacon || {}),
              cameraActive: frame.cameraActive,
              cameraShareEnabled: frame.cameraShareEnabled,
              updatedAt: frame.capturedAt,
            },
            updatedAt: frame.capturedAt,
          };
        });
      },
      onLiveEvent: ({ event, updatedAt }) => {
        setRoom((prev) => {
          if (!prev) return prev;
          const curEvents = prev.liveEvents || [];
          if (curEvents.some((e) => e.id === event.id)) return prev;
          return {
            ...prev,
            liveEvents: [event, ...curEvents].slice(0, 30),
            updatedAt,
          };
        });
      },
      onEncouragementNote: ({ note, event, updatedAt }) => {
        setRoom((prev) => {
          if (!prev) return prev;
          const curNotes = prev.encouragementNotes || [];
          const exists = curNotes.some((n) => n.id === note.id);
          const nextNotes = exists
            ? curNotes.map((n) => (n.id === note.id ? { ...n, ...note } : n))
            : [note, ...curNotes].slice(0, 20);
          const curEvents = prev.liveEvents || [];
          const nextEvents =
            event && !curEvents.some((e) => e.id === event.id)
              ? [event, ...curEvents].slice(0, 30)
              : curEvents;
          return {
            ...prev,
            encouragementNotes: nextNotes,
            liveEvents: nextEvents,
            updatedAt,
          };
        });
      },
      onNoteAcknowledged: ({ noteId, acknowledgedAt, event, updatedAt }) => {
        setRoom((prev) => {
          if (!prev) return prev;
          const curNotes = prev.encouragementNotes || [];
          const nextNotes = curNotes.map((n) =>
            n.id === noteId ? { ...n, acknowledgedAt } : n
          );
          const curEvents = prev.liveEvents || [];
          const nextEvents =
            event && !curEvents.some((e) => e.id === event.id)
              ? [event, ...curEvents].slice(0, 30)
              : curEvents;
          return {
            ...prev,
            encouragementNotes: nextNotes,
            liveEvents: nextEvents,
            updatedAt,
          };
        });
      },
      onPresence: ({ connectedParents, studentOnline }) => {
        setRoom((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            connectedParents,
            studentOnline,
            liveFrameDataUrl: studentOnline ? prev.liveFrameDataUrl : undefined,
            beacon: studentOnline
              ? prev.beacon
              : {
                  ...prev.beacon,
                  cameraActive: false,
                },
          };
        });
      },
    });

    return () => {
      sock.disconnect();
      socketRef.current = null;
    };
  }, [connectedCode]);

  // Lightweight HTTP fallback polling only if WebSocket is reconnecting/disconnected
  useEffect(() => {
    if (!connectedCode || socketStatus === 'connected') return;
    const timer = window.setInterval(() => {
      refreshRoom(connectedCode, true);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [connectedCode, socketStatus, refreshRoom]);

  const handlePairSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return;
    refreshRoom(clean, false, true);
  };

  const handleUnpairDevice = (targetShareCode: string) => {
    const nextList = removePairedChildDevice(targetShareCode);
    setSavedDevices(nextList);
    if (connectedCode === targetShareCode.toUpperCase()) {
      setConnectedCode('');
      setRoom(null);
      setCodeInput('');
      setSyncSource('missing');
      onPairedRoomChange?.(null);
    }
  };

  // Cleanup audio recorder resources on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore stop errors
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const dispatchEncouragementNote = async (
    payload: Omit<ParentEncouragementNote, 'id' | 'timestamp'>
  ) => {
    if (!room) return;
    setSendingNote(true);
    setNoteFeedback(null);

    const note: ParentEncouragementNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...payload,
    };

    // Optimistically add locally so parent immediately sees sent message
    setRoom((prev) => {
      if (!prev) return prev;
      const cur = prev.encouragementNotes || [];
      if (cur.some((n) => n.id === note.id)) return prev;
      return {
        ...prev,
        encouragementNotes: [note, ...cur].slice(0, 20),
        updatedAt: note.timestamp,
      };
    });

    // Push via WebSocket if open, and persist idempotently over HTTP
    socketRef.current?.sendEncouragementNote(note);
    const res = await postParentEncouragementNote(room.shareCode, note);

    if (res.ok) {
      setNoteFeedback({
        tone: 'success',
        text:
          note.mode === 'audio'
            ? `Voice note (${note.durationSec || 1}s) delivered to ${room.studentName.split(' ')[0]}'s Study Desk.`
            : `Note sent to ${room.studentName.split(' ')[0]}'s Study Desk.`,
      });
    } else if (socketStatus === 'connected') {
      setNoteFeedback({
        tone: 'success',
        text: `Note pushed live via WebSocket to ${room.studentName.split(' ')[0]}'s Study Desk.`,
      });
    } else {
      setNoteFeedback({
        tone: 'error',
        text: res.error || 'Could not reach the server to save this note. Please retry.',
      });
    }

    setSendingNote(false);
  };

  const handleSendTextNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = noteText.trim();
    if (!clean || !room) return;
    setNoteText('');
    await dispatchEncouragementNote({
      senderLabel: senderLabel.trim() || 'Parent',
      mode: 'text',
      text: clean.slice(0, 280),
      speakAloud,
    });
  };

  const handleSendQuickPreset = async (presetText: string) => {
    if (!room || sendingNote) return;
    await dispatchEncouragementNote({
      senderLabel: senderLabel.trim() || 'Parent',
      mode: 'text',
      text: presetText,
      speakAloud,
    });
  };

  const stopVoiceRecording = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // Ignore stop errors
    }
    setIsRecording(false);
  };

  const startVoiceRecording = async () => {
    setRecorderError(null);
    setNoteFeedback(null);
    setRecordedAudioUrl(null);
    setRecordedDurationSec(0);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecorderError(
        'Audio recording is unavailable in this browser. You can still send typed or voice-read text notes.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const candidateTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
      let chosenType = '';
      for (const mime of candidateTypes) {
        if (!mime || MediaRecorder.isTypeSupported(mime)) {
          chosenType = mime;
          break;
        }
      }

      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      setRecordingSec(0);
      setIsRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;

        const duration = Math.max(
          1,
          Math.min(25, Math.round((Date.now() - recordStartMsRef.current) / 1000))
        );
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || chosenType || 'audio/webm',
        });
        audioChunksRef.current = [];

        if (blob.size === 0) {
          setRecorderError('No audio was captured. Try recording again.');
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) {
            setRecorderError('Unable to process recorded audio.');
            return;
          }
          if (dataUrl.length > 440000) {
            setRecorderError('Recording was slightly too large. Please keep voice notes under 20 seconds.');
            return;
          }
          setRecordedAudioUrl(dataUrl);
          setRecordedDurationSec(duration);
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartMsRef.current) / 1000);
        setRecordingSec(elapsed);
        if (elapsed >= 25) {
          stopVoiceRecording();
        }
      }, 300);
    } catch {
      setRecorderError(
        'Microphone access was denied or unavailable. Allow microphone permission or send a text note instead.'
      );
      setIsRecording(false);
    }
  };

  const handleSendRecordedAudio = async () => {
    if (!recordedAudioUrl || !room) return;
    const caption = noteText.trim();
    const audioUrl = recordedAudioUrl;
    const dur = recordedDurationSec || 1;
    setRecordedAudioUrl(null);
    setRecordedDurationSec(0);
    setNoteText('');
    await dispatchEncouragementNote({
      senderLabel: senderLabel.trim() || 'Parent',
      mode: 'audio',
      text: caption ? caption.slice(0, 280) : `Voice encouragement (${dur}s)`,
      audioDataUrl: audioUrl,
      durationSec: dur,
    });
  };

  const handleGenerateAiVerdict = async () => {
    if (!room) return;
    setVerdictLoading(true);
    setVerdictError(null);
    try {
      const res = await fetch('/api/parent-verdict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: room.studentName,
          boardDisplay: room.boardDisplay,
          standard: room.standard,
          beacon: room.beacon,
          recentSessions: room.recentSessions,
          teacherChecks: room.teacherChecks,
          overallCurrentPct: room.overallCurrentPct,
          projectedFinalPct: room.projectedFinalPct,
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        data = { error: `AI Parent Verdict returned HTTP ${res.status}. Please retry.` };
      }
      if (!res.ok) {
        setVerdictError(
          typeof data.error === 'string'
            ? data.error
            : `Unable to generate AI Parent Verdict (HTTP ${res.status}).`
        );
        return;
      }

      const report: ParentVerdictReport = {
        generatedAt:
          typeof data.generatedAt === 'string' ? data.generatedAt : new Date().toISOString(),
        moodTone: (data.moodTone as ParentVerdictReport['moodTone']) || 'watch',
        headline: String(data.headline || ''),
        attentivenessSummary: String(data.attentivenessSummary || ''),
        sleepinessAssessment: String(data.sleepinessAssessment || ''),
        learningCheckSummary: String(data.learningCheckSummary || ''),
        suggestedParentAction: String(data.suggestedParentAction || ''),
      };

      const updatedRoom: ParentSyncedRoom = {
        ...room,
        latestParentVerdict: report,
        updatedAt: new Date().toISOString(),
      };
      setRoom(updatedRoom);
      await publishParentSync(updatedRoom);
    } catch (err) {
      setVerdictError(
        err instanceof Error && err.message
          ? `Connection error (${err.message}). Please retry.`
          : 'Unable to reach AI Parent Verdict service.'
      );
    } finally {
      setVerdictLoading(false);
    }
  };

  const beacon = room?.beacon;
  const liveState = beacon?.state || 'offline';
  const cameraShareEnabled = beacon?.cameraShareEnabled !== false;
  const cameraActive = Boolean(beacon?.cameraActive);
  const liveFrameDataUrl = room?.liveFrameDataUrl;
  const isLocalProfileMatch = useMemo(() => {
    if (!room) return false;
    const code = room.shareCode.toUpperCase();
    return localProfiles.some((p) => (p.shareCode || '').toUpperCase() === code);
  }, [room, localProfiles]);

  const handleSaveSnapshot = useCallback(() => {
    if (!liveFrameDataUrl || !room) return;
    try {
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = liveFrameDataUrl;
      a.download = `${room.studentName.replace(/\s+/g, '_').toLowerCase()}_study_cam_${stamp}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setCameraRequestNotice(`Snapshot saved (${new Date().toLocaleTimeString()}).`);
      window.setTimeout(() => setCameraRequestNotice(null), 2600);
    } catch {
      // Ignore download failure
    }
  }, [liveFrameDataUrl, room]);

  const handleRequestStudentCamera = useCallback(async () => {
    if (!room || cameraRequestSending) return;
    setCameraRequestSending(true);
    setCameraRequestNotice(null);
    const label = senderLabel.trim() || 'Parent';
    socketRef.current?.sendCameraRequest(label);
    const ok = await postCameraRequest(room.shareCode, label);
    setCameraRequestNotice(
      ok
        ? `Camera request sent to ${room.studentName.split(' ')[0]}'s Study Desk.`
        : 'Camera prompt queued over live sync.'
    );
    setCameraRequestSending(false);
    window.setTimeout(() => setCameraRequestNotice(null), 4000);
  }, [room, cameraRequestSending, senderLabel]);

  const scheduleStats = useMemo(() => {
    const lines = room?.scheduleLines || [];
    const total = lines.length;
    const completed = lines.filter((l) => l.status === 'completed').length;
    const totalTargetSec = lines.reduce((acc, l) => acc + Math.max(60, l.durationMinutes * 60), 0);
    const totalElapsedSec = lines.reduce((acc, l) => acc + (l.elapsedSec || 0), 0);
    const totalFocusedSec = lines.reduce((acc, l) => acc + (l.focusedSec || 0), 0);
    const overallPct =
      totalTargetSec > 0 ? Math.min(100, Math.round((totalElapsedSec / totalTargetSec) * 100)) : 0;
    return {
      lines,
      total,
      completed,
      totalElapsedSec,
      totalFocusedSec,
      overallPct,
    };
  }, [room?.scheduleLines]);

  const consistencySnapshot = useMemo(() => {
    if (!room) return null;
    if (room.consistencyHeatmap && Array.isArray(room.consistencyHeatmap.days)) {
      return room.consistencyHeatmap;
    }
    return buildStudyConsistencySnapshot({
      dailyHours: 2.5,
      focusSessions: room.recentSessions,
      teacherChecks: room.teacherChecks,
      scheduleLines: room.scheduleLines,
      liveBeacon: room.beacon,
    });
  }, [room]);

  const stateBannerMap: Record<
    string,
    { title: string; subtitle: string; cardTone: string; icon: React.ReactNode }
  > = {
    focused: {
      title: 'Reading Book & Focused',
      subtitle: 'Eyes open, gaze locked onto the book, and staying steadily focused on study.',
      cardTone: 'bg-teal-50 border-teal-200 text-teal-950',
      icon: <CheckCircle2 className="w-6 h-6 text-teal-700 shrink-0" />,
    },
    drowsy: {
      title: 'Feeling Sleepy / Eyes Closing',
      subtitle: 'Camera noticed prolonged eye closure or drowsiness—an audio reminder was triggered.',
      cardTone: 'bg-amber-50 border-amber-300 text-amber-950',
      icon: <Moon className="w-6 h-6 text-amber-700 shrink-0" />,
    },
    distracted: {
      title:
        beacon?.gazeTarget === 'no_book_visible'
          ? 'No Book Visible in Study Desk'
          : beacon?.gazeTarget === 'phone_detected'
          ? 'Phone Detected on Study Desk'
          : beacon?.gazeTarget === 'looking_at_camera_or_up'
          ? 'Not Looking at Book (Camera / Room)'
          : 'Looking Away from Book',
      subtitle:
        beacon?.gazeTarget === 'no_book_visible'
          ? 'Student is at the desk, but no open physical book is visible in camera view right now.'
          : beacon?.gazeTarget === 'phone_detected'
          ? 'Desk camera spotted a cell phone instead of an open study book.'
          : beacon?.gazeTarget === 'looking_at_camera_or_up'
          ? 'Eyes were looking straight at the camera or upward instead of the study book.'
          : 'Attention drifted away from the book; audio reminder triggered.',
      cardTone: 'bg-rose-50 border-rose-200 text-rose-950',
      icon: <AlertTriangle className="w-6 h-6 text-rose-700 shrink-0" />,
    },
    away: {
      title: 'Away from Desk / Idle',
      subtitle: 'Student stepped away or went idle during an active scheduled study line.',
      cardTone: 'bg-rose-50 border-rose-200 text-rose-950',
      icon: <AlertTriangle className="w-6 h-6 text-rose-700 shrink-0" />,
    },
    break: {
      title: 'On Scheduled Study Break',
      subtitle: 'Completed a study block and resting cleanly before the next subject.',
      cardTone: 'bg-blue-50 border-blue-200 text-blue-950',
      icon: <Coffee className="w-6 h-6 text-blue-700 shrink-0" />,
    },
    idle: {
      title: 'Desk Open · Camera Standby',
      subtitle:
        beacon?.activeActivity ||
        'Student is signed into their workspace; Focus Camera is currently paused or off.',
      cardTone: 'bg-slate-50 border-slate-200 text-slate-900',
      icon: <Eye className="w-6 h-6 text-slate-600 shrink-0" />,
    },
    offline: {
      title: 'Waiting for Live Desk Sync',
      subtitle: 'Ask your child to sign into their Student Study Desk with Share Code enabled.',
      cardTone: 'bg-slate-50 border-slate-200 text-slate-900',
      icon: <ShieldCheck className="w-6 h-6 text-slate-600 shrink-0" />,
    },
  };

  const heroBanner = stateBannerMap[liveState] || stateBannerMap.offline;

  const renderEventIcon = (sev: ParentLiveEvent['severity']) => {
    if (sev === 'good') return <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />;
    if (sev === 'warn') return <Moon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />;
    if (sev === 'alert') return <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />;
    return <Activity className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />;
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Mobile-First Share Code Pairing Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <HeartHandshake className="w-4 h-4 shrink-0" />
              <span>Live Cross-Device Parent Monitor</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Watch Live Study Desk, Camera Stream &amp; Real-Time Progression
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Enter your child&apos;s 6-character Share Code from any device to see their live desk camera feed, active study task, line-by-line schedule completion, drowsiness alerts, and subject progress in real time.
            </p>
          </div>
        </div>

        <form onSubmit={handlePairSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 relative">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              maxLength={10}
              placeholder="Enter 6-Char Share Code or 6-Digit Quick PIN (e.g. AARAV6)"
              className="w-full min-h-[46px] px-4 py-2 text-sm font-mono font-semibold tracking-wider uppercase border border-slate-300 rounded-xl bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Link2 className="w-4 h-4" />
            <span>{loading ? 'Pairing...' : connectedCode ? 'Pair / Switch' : 'Pair Instantly'}</span>
          </button>
        </form>

        {savedDevices.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Paired devices on this phone:</span>
            {savedDevices.map((d) => {
              const isSelected = connectedCode === d.shareCode;
              return (
                <div
                  key={d.shareCode}
                  className={`inline-flex items-center rounded-lg border overflow-hidden ${
                    isSelected
                      ? 'border-blue-300 bg-blue-50 text-blue-900'
                      : 'border-slate-300 bg-slate-50 text-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCodeInput(d.shareCode);
                      refreshRoom(d.shareCode, false, true);
                    }}
                    className="min-h-[34px] px-3 py-1 font-medium hover:bg-white/60 inline-flex items-center gap-1.5"
                  >
                    <span>{d.studentName.split(' ')[0]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold">{d.shareCode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUnpairDevice(d.shareCode)}
                    title={`Unpair ${d.studentName}`}
                    aria-label={`Unpair ${d.studentName}`}
                    className="min-h-[34px] px-2 py-1 border-l border-current/15 text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {!standaloneMode && localProfiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Quick pair on this device:</span>
            {localProfiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const sc = (p.shareCode || 'AARAV6').toUpperCase();
                  setCodeInput(sc);
                  setConnectedCode(sc);
                  refreshRoom(sc);
                }}
                className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-medium text-slate-800"
              >
                {p.studentName.split(' ')[0]} · <span className="font-mono">{p.shareCode || 'AARAV6'}</span>
              </button>
            ))}
          </div>
        )}

        {!standaloneMode && localProfiles.length === 0 && onLoadSampleStudent && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Want to preview with a sample child profile first?</span>
            <button
              type="button"
              onClick={() => {
                onLoadSampleStudent();
                setCodeInput('AARAV6');
                setConnectedCode('AARAV6');
                window.setTimeout(() => refreshRoom('AARAV6'), 180);
              }}
              className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-medium text-blue-700"
            >
              Load Sample Student (AARAV6)
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Connected Parent Live Dashboard */}
      {room && (
        <div className="space-y-5">
          {/* Student Overview & Real-Time Connection Strip */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-blue-700" />
                <h2 className="text-lg font-bold text-slate-900">{room.studentName}</h2>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                    room.studentOnline ? 'text-teal-700' : 'text-slate-500'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>
                    {room.studentOnline
                      ? 'Student Online Live'
                      : `Offline · Last seen ${new Date(room.updatedAt).toLocaleTimeString()}`}
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {room.standard} · {room.boardDisplay}
                {room.schoolName ? ` · ${room.schoolName}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="text-right text-[11px] text-slate-500 font-mono tabular-nums mr-1">
                <div>
                  {socketStatus === 'connected' || syncSource === 'live-ws'
                    ? 'Live WebSocket Stream'
                    : syncSource === 'live-server'
                    ? 'Live Server Sync'
                    : 'Local Sync Cache'}
                </div>
                <div>Updated {new Date(room.updatedAt).toLocaleTimeString()}</div>
              </div>
              <button
                type="button"
                onClick={() => refreshRoom(room.shareCode)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => handleUnpairDevice(room.shareCode)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200 text-xs font-medium text-slate-700 flex items-center gap-1.5"
                title="Disconnect and forget this paired code from this device"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Unpair</span>
              </button>
            </div>
          </div>

          {/* Live Desk Camera Monitor + Real-Time Study Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Live Mirrored Student Desk Camera */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Camera className="w-4 h-4 text-blue-700 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    Live Student Desk Camera
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {cameraActive && cameraShareEnabled && liveFrameDataUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewPaused((p) => !p)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        {previewPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                        <span>{previewPaused ? 'Resume' : 'Pause'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveSnapshot}
                        title="Save current desk camera frame"
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3 h-3" />
                        <span>Snapshot</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCameraTheaterOpen(true)}
                        title="Expand live camera view"
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Expand</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center">
                {!cameraShareEnabled ? (
                  <div className="p-6 text-center text-slate-200 space-y-3 max-w-sm">
                    <VideoOff className="w-9 h-9 text-slate-400 mx-auto" />
                    <div className="text-sm font-semibold text-white">
                      Student Paused Live Video Sharing
                    </div>
                    <p className="text-xs text-slate-400">
                      Privacy mode is ON in the student&apos;s Focus Camera settings. Live focus status, alerts, and progression continue updating in real time.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleRequestStudentCamera}
                        disabled={cameraRequestSending}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>{cameraRequestSending ? 'Sending...' : 'Request Video View'}</span>
                      </button>
                      {!standaloneMode && isLocalProfileMatch && onOpenStudentCamera && (
                        <button
                          type="button"
                          onClick={() => onOpenStudentCamera(room.shareCode, true)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium whitespace-nowrap"
                        >
                          Open Student Camera
                        </button>
                      )}
                    </div>
                  </div>
                ) : cameraActive && liveFrameDataUrl && !previewPaused ? (
                  <>
                    <img
                      src={liveFrameDataUrl}
                      alt={`${room.studentName} live study desk camera`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-700/90 text-white text-[11px] font-mono font-bold tracking-wide">
                        <Radio className="w-3 h-3" />
                        <span>LIVE CAM</span>
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-black/70 text-white text-[11px] font-mono tabular-nums">
                        {room.liveFrameUpdatedAt
                          ? new Date(room.liveFrameUpdatedAt).toLocaleTimeString()
                          : 'Streaming'}
                      </span>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                          liveState === 'focused'
                            ? 'bg-teal-700/95 text-white'
                            : liveState === 'drowsy'
                            ? 'bg-amber-600/95 text-white'
                            : 'bg-rose-700/95 text-white'
                        }`}
                      >
                        {heroBanner.title}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-black/70 text-white text-xs font-mono tabular-nums">
                        Book:{' '}
                        {beacon?.lookingAtBook
                          ? `Reading (${beacon?.bookFocusPct ?? 90}%)`
                          : beacon?.gazeTarget === 'no_book_visible'
                          ? 'No Book'
                          : beacon?.gazeTarget === 'phone_detected'
                          ? 'Phone Seen'
                          : 'Off Book'}{' '}
                        · Eyes: {beacon?.eyeOpennessPct ? `${beacon.eyeOpennessPct}%` : '--'}
                      </span>
                    </div>
                  </>
                ) : previewPaused && cameraActive ? (
                  <div className="p-6 text-center text-slate-200 space-y-3 max-w-sm">
                    <Pause className="w-9 h-9 text-slate-400 mx-auto" />
                    <div className="text-sm font-semibold text-white">Parent Preview Paused</div>
                    <p className="text-xs text-slate-400">
                      Click Resume above anytime to watch the student&apos;s live camera stream again.
                    </p>
                  </div>
                ) : (
                  <div className="p-6 text-center text-slate-200 space-y-3 max-w-sm">
                    <CameraOff className="w-9 h-9 text-slate-400 mx-auto" />
                    <div className="text-sm font-semibold text-white">
                      {liveState === 'break'
                        ? 'Scheduled Break in Progress'
                        : room.studentOnline
                        ? 'Focus Camera Currently Standby'
                        : 'Waiting for Student Camera'}
                    </div>
                    <p className="text-xs text-slate-400">
                      {liveState === 'break'
                        ? `Resting (${formatMinsSecs(beacon?.breakRemainingSec || 0)} left). Live video resumes when the next study block begins.`
                        : `Current workspace activity: ${beacon?.activeActivity || 'Study Desk Ready'}. Once the student taps "Start Focus Camera", live video streams here automatically.`}
                    </p>
                    {liveState !== 'break' && (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {!standaloneMode && isLocalProfileMatch && onOpenStudentCamera ? (
                          <button
                            type="button"
                            onClick={() => onOpenStudentCamera(room.shareCode, true)}
                            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Start Student Camera Here</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleRequestStudentCamera}
                            disabled={cameraRequestSending}
                            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>{cameraRequestSending ? 'Sending Request...' : 'Ask Student to Start Camera'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <p className="min-w-0 flex-1">
                  <span className="font-semibold text-slate-800">Desk Observation:</span>{' '}
                  {beacon?.stateReason || 'Waiting for live camera telemetry.'}
                </p>
                {cameraActive && cameraShareEnabled && !liveFrameDataUrl && (
                  <span className="text-[11px] font-mono text-blue-700 whitespace-nowrap">
                    Buffering live frame...
                  </span>
                )}
              </div>

              {cameraRequestNotice && (
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
                  {cameraRequestNotice}
                </div>
              )}

              {/* Theater Expand Live Camera Overlay */}
              {cameraTheaterOpen && liveFrameDataUrl && (
                <div
                  className="fixed inset-0 z-50 bg-slate-950/90 p-4 sm:p-6 flex items-center justify-center"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Expanded Live Student Desk Camera"
                >
                  <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl">
                    <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Radio className="w-4 h-4 text-rose-700" />
                        <span>{room.studentName} · Live Desk Camera</span>
                        <span className="text-xs font-normal text-slate-500">
                          {beacon?.activeSubject || 'General Study'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveSnapshot}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Save Snapshot</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCameraTheaterOpen(false)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Close View</span>
                        </button>
                      </div>
                    </div>
                    <div className="relative aspect-[4/3] bg-slate-950">
                      <img
                        src={liveFrameDataUrl}
                        alt={`${room.studentName} expanded live desk camera`}
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex flex-wrap items-center justify-between gap-2 text-white text-xs">
                        <span className="font-semibold">{heroBanner.title}</span>
                        <span className="font-mono tabular-nums">
                          Eye Alertness: {beacon?.eyeOpennessPct ? `${beacon.eyeOpennessPct}%` : '--'} · Updated{' '}
                          {room.liveFrameUpdatedAt
                            ? new Date(room.liveFrameUpdatedAt).toLocaleTimeString()
                            : 'Live'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Real-Time Activity & Progression Overview */}
            <div className={`lg:col-span-6 border rounded-2xl p-5 flex flex-col justify-between space-y-4 ${heroBanner.cardTone}`}>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  {heroBanner.icon}
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide opacity-80">
                      What {room.studentName.split(' ')[0]} Is Doing Right Now
                    </div>
                    <h3 className="text-xl font-bold mt-0.5">{heroBanner.title}</h3>
                    <p className="text-xs sm:text-sm mt-1 opacity-90">
                      {beacon?.activeActivity || heroBanner.subtitle}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="bg-white/85 rounded-xl p-3 border border-black/5">
                    <div className="text-[11px] text-slate-500">Current Subject &amp; Block</div>
                    <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                      {beacon?.activeSubject || 'General Study'}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {beacon?.scheduleStepLabel || 'Ready'}
                    </div>
                  </div>

                  <div className="bg-white/85 rounded-xl p-3 border border-black/5">
                    <div className="text-[11px] text-slate-500">Eye &amp; Book Gaze</div>
                    <div
                      className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                        !cameraActive
                          ? 'text-slate-900'
                          : beacon?.lookingAtBook
                          ? 'text-teal-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {!cameraActive
                        ? '--'
                        : beacon?.lookingAtBook
                        ? `On Book (${beacon?.bookFocusPct ?? 85}%)`
                        : beacon?.gazeTarget === 'no_book_visible'
                        ? 'No Book Visible'
                        : beacon?.gazeTarget === 'phone_detected'
                        ? 'Phone Detected'
                        : 'Off Book'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {cameraActive
                        ? `${beacon?.bookDetected ? 'Book in frame' : 'No book in frame'} · Eyes ${beacon?.eyeOpennessPct || 0}%`
                        : 'Camera paused'}
                    </div>
                  </div>

                  <div className="bg-white/85 rounded-xl p-3 border border-black/5">
                    <div className="text-[11px] text-slate-500">Focused Time Now</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-teal-700 mt-0.5">
                      {formatMinsSecs(beacon?.sessionFocusedSec || 0)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      of {formatMinsSecs(beacon?.sessionElapsedSec || 0)} elapsed
                    </div>
                  </div>

                  <div className="bg-white/85 rounded-xl p-3 border border-black/5">
                    <div className="text-[11px] text-slate-500">Sleep / Away Alerts</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-0.5">
                      {(beacon?.drowsyAlerts || 0) + (beacon?.distractionAlerts || 0)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {beacon?.drowsyAlerts || 0} sleep · {beacon?.distractionAlerts || 0} away
                    </div>
                  </div>
                </div>
              </div>

              {/* Overall Daily Study Progression Bar */}
              <div className="bg-white/90 rounded-xl p-3.5 border border-black/5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">
                    Today&apos;s Daily Study Progression
                  </span>
                  <span className="font-mono tabular-nums font-bold text-blue-700">
                    {scheduleStats.completed}/{scheduleStats.total || 0} blocks · {scheduleStats.overallPct}%
                  </span>
                </div>
                <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 rounded-full transition-all duration-300"
                    style={{ width: `${scheduleStats.overallPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                  <span>Focused total: {formatMinsSecs(scheduleStats.totalFocusedSec)}</span>
                  <span>
                    Exam Forecast: {room.overallCurrentPct.toFixed(1)}% → {room.projectedFinalPct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick-Action Parent Encouragement Messenger (Instant Audio & Text Notes) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <MessageSquareHeart className="w-5 h-5 text-blue-700 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Quick-Action Parent Encouragement Box
                  </h3>
                  <p className="text-xs text-slate-600">
                    Send an instant text cheer, spoken reminder, or recorded voice note straight to{' '}
                    {room.studentName.split(' ')[0]}&apos;s active Study Desk.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500">From:</span>
                {(['Parent', 'Mom', 'Dad'] as const).map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSenderLabel(label)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg border font-medium whitespace-nowrap ${
                      senderLabel === label
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Instant Presets, Text Note & Voice Recorder */}
              <div className="lg:col-span-7 space-y-3.5">
                {/* One-Tap Quick Encouragement Buttons */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    One-Tap Instant Encouragement
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Great focus! Keep going',
                      'Take a sip of water',
                      'Stay awake — break is near',
                      'Proud of your effort today',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={sendingNote}
                        onClick={() => handleSendQuickPreset(preset)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-medium disabled:opacity-50 whitespace-nowrap"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Text Note Form */}
                <form onSubmit={handleSendTextNote} className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      maxLength={280}
                      placeholder={`Write an encouraging note for ${room.studentName.split(' ')[0]}...`}
                      className="flex-1 min-h-[42px] px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    />
                    <button
                      type="submit"
                      disabled={sendingNote || !noteText.trim()}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingNote ? 'Sending...' : 'Send Text Note'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={speakAloud}
                        onChange={(e) => setSpeakAloud(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-700"
                      />
                      <Volume2 className="w-3.5 h-3.5 text-blue-700" />
                      <span>Read text note aloud gently on student desk</span>
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {noteText.length}/280
                    </span>
                  </div>
                </form>

                {/* Live Voice Note Recorder */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <Mic className="w-4 h-4 text-blue-700" />
                      <span>Voice Note Recording (up to 25s)</span>
                    </div>

                    {!isRecording && !recordedAudioUrl && (
                      <button
                        type="button"
                        onClick={startVoiceRecording}
                        disabled={sendingNote}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>Record Voice Note</span>
                      </button>
                    )}

                    {isRecording && (
                      <button
                        type="button"
                        onClick={stopVoiceRecording}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span className="font-mono tabular-nums">
                          Stop Recording ({recordingSec}s / 25s)
                        </span>
                      </button>
                    )}
                  </div>

                  {recordedAudioUrl && !isRecording && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                      <audio
                        controls
                        src={recordedAudioUrl}
                        className="h-9 flex-1 min-w-0"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRecordedAudioUrl(null);
                            setRecordedDurationSec(0);
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 flex items-center gap-1 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Discard</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSendRecordedAudio}
                          disabled={sendingNote}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Audio ({recordedDurationSec}s)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {recorderError && (
                    <p className="text-xs text-rose-700">{recorderError}</p>
                  )}
                </div>

                {noteFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                      noteFeedback.tone === 'success'
                        ? 'bg-teal-50 border-teal-200 text-teal-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{noteFeedback.text}</span>
                  </div>
                )}
              </div>

              {/* Right: Recent Encouragement Notes & Student Acknowledgement Status */}
              <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Recent Notes Sent ({(room.encouragementNotes || []).length})
                  </span>
                  <span className="text-[11px] text-slate-500">Live read receipt</span>
                </div>

                {!room.encouragementNotes || room.encouragementNotes.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No encouragement notes sent yet in this session. Tap a quick cheer above or record a short voice message.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {room.encouragementNotes.map((n) => (
                      <div
                        key={n.id}
                        className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-900">
                            {n.senderLabel} · {n.mode === 'audio' ? 'Voice Note' : 'Text Note'}
                          </span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {new Date(n.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 leading-snug">{n.text}</p>
                        {n.mode === 'audio' && n.audioDataUrl && (
                          <audio controls src={n.audioDataUrl} className="w-full h-8 mt-1" />
                        )}
                        <div className="flex items-center justify-between text-[11px] pt-0.5">
                          <span className="text-slate-500">
                            {n.mode === 'text' && n.speakAloud ? 'Spoken aloud on desk' : n.mode === 'audio' ? `${n.durationSec || 1}s audio` : 'Silent banner'}
                          </span>
                          {n.acknowledgedAt ? (
                            <span className="font-semibold text-teal-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Student Saw &amp; Thanked</span>
                            </span>
                          ) : (
                            <span className="text-slate-500">Delivered · Waiting reply</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Live Line-by-Line Schedule + Real-Time Activity Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Live Line-by-Line Daily Schedule */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-blue-700" />
                  <h3 className="text-base font-semibold text-slate-900">
                    Live Study Schedule Progression ({scheduleStats.completed}/{scheduleStats.total})
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Auto-updates live
                </span>
              </div>

              {scheduleStats.lines.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Daily study blocks will appear here as soon as the student sets subjects or opens their Study Desk.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {scheduleStats.lines.map((line) => {
                    const targetSec = Math.max(60, line.durationMinutes * 60);
                    const pct = Math.min(100, Math.round(((line.elapsedSec || 0) / targetSec) * 100));
                    const isRunning = line.status === 'in_progress';
                    return (
                      <div
                        key={line.order}
                        className={`py-3 px-2.5 rounded-xl transition-colors ${
                          isRunning ? 'bg-blue-50/75' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">
                            {line.order}. {line.subject}
                          </span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {formatMinsSecs(line.elapsedSec || 0)} / {line.durationMinutes}m ({pct}%)
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mt-1">
                          <span className="truncate">{line.focusGoal}</span>
                          <span
                            className={`font-semibold shrink-0 ${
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
                              ? 'Studying Now'
                              : line.status === 'paused'
                              ? 'Paused'
                              : 'Up Next'}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              line.status === 'completed' ? 'bg-teal-600' : 'bg-blue-700'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {(line.drowsyAlerts > 0 || line.distractionAlerts > 0) && (
                          <div className="text-[11px] text-amber-700 mt-1 font-mono tabular-nums">
                            {line.drowsyAlerts} sleepy · {line.distractionAlerts} away alerts in this block
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Activity & Alert Timeline */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-700" />
                  <h3 className="text-base font-semibold text-slate-900">
                    Live Activity &amp; Alert Feed
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {(room.liveEvents || []).length} events
                </span>
              </div>

              {!room.liveEvents || room.liveEvents.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  Live updates will stream here automatically when {room.studentName.split(' ')[0]} switches study sections, starts Focus Camera, triggers a sleep/away nudge, or completes a block.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                  {room.liveEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5"
                    >
                      {renderEventIcon(evt.severity)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {evt.title}
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-slate-500 shrink-0">
                            {new Date(evt.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                          {evt.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Weekly Study Streak & Consistency Heatmap */}
          {consistencySnapshot && (
            <StudyConsistencyHeatmap
              snapshot={consistencySnapshot}
              studentFirstName={room.studentName.split(' ')[0]}
              viewerRole="parent"
            />
          )}

          {/* Subject-Wise Academic Progression Tracker */}
          {room.subjectProgress && room.subjectProgress.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-blue-700" />
                  <h3 className="text-base font-semibold text-slate-900">
                    Subject-Wise Progress: Current vs Projected vs Target
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  Overall: {room.overallCurrentPct.toFixed(1)}% → Projected {room.projectedFinalPct.toFixed(1)}%
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {room.subjectProgress.map((subj) => (
                  <div
                    key={subj.subject}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 truncate">{subj.subject}</span>
                      <span
                        className={`font-semibold shrink-0 ${
                          subj.status === 'Urgent Attention'
                            ? 'text-rose-700'
                            : subj.status === 'Needs Focus'
                            ? 'text-amber-700'
                            : 'text-teal-700'
                        }`}
                      >
                        {subj.status}
                      </span>
                    </div>

                    <div className="relative h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 bg-blue-300 rounded-full"
                        style={{ width: `${Math.min(100, subj.projectedPct)}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 bg-blue-700 rounded-full"
                        style={{ width: `${Math.min(100, subj.currentPct)}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600">
                      <span>
                        Now: <strong className="text-slate-900">{subj.currentPct}%</strong> → Est:{' '}
                        <strong className="text-blue-700">{subj.projectedPct}%</strong>
                      </span>
                      <span>
                        Target: {subj.targetPct}% · {subj.allocatedMinutesPerDay}m/day
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Parent Verdict Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-700" />
                  <span>AI Parent Study &amp; Attentiveness Verdict</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Synthesizes live focus camera alertness, drowsiness patterns, and Human AI Teacher Q&amp;A mastery.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateAiVerdict}
                disabled={verdictLoading}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-2 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{verdictLoading ? 'Analyzing...' : 'Generate Fresh AI Verdict'}</span>
              </button>
            </div>

            {verdictError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                {verdictError}
              </div>
            )}

            {room.latestParentVerdict ? (
              <div className="space-y-3">
                <div
                  className={`p-3.5 rounded-xl border text-sm font-semibold ${
                    room.latestParentVerdict.moodTone === 'great'
                      ? 'bg-teal-50 border-teal-200 text-teal-950'
                      : room.latestParentVerdict.moodTone === 'alert'
                      ? 'bg-rose-50 border-rose-200 text-rose-950'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  {room.latestParentVerdict.headline}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-semibold text-slate-900">Attentiveness &amp; Focus</div>
                    <p className="text-slate-600 leading-relaxed">
                      {room.latestParentVerdict.attentivenessSummary}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-semibold text-slate-900">Sleepiness / Laziness Check</div>
                    <p className="text-slate-600 leading-relaxed">
                      {room.latestParentVerdict.sleepinessAssessment}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-semibold text-slate-900">Post-Study Q&amp;A Learning</div>
                    <p className="text-slate-600 leading-relaxed">
                      {room.latestParentVerdict.learningCheckSummary}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-1">
                    <div className="font-semibold text-blue-950">Recommended Parent Support</div>
                    <p className="text-blue-900 leading-relaxed">
                      {room.latestParentVerdict.suggestedParentAction}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                Tap <strong>Generate Fresh AI Verdict</strong> above to get an instant plain-English parent assessment combining live focus camera telemetry and recent Q&amp;A results.
              </div>
            )}
          </div>

          {/* Human AI Teacher Post-Study Q&A Comprehension Feed */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-blue-700" />
                <h3 className="text-base font-semibold text-slate-900">
                  Post-Study Human AI Teacher Q&amp;A Results ({room.teacherChecks.length})
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Avg Marks: {room.overallCurrentPct.toFixed(1)}% → Projected {room.projectedFinalPct.toFixed(1)}%
              </span>
            </div>

            {room.teacherChecks.length === 0 ? (
              <p className="text-xs text-slate-500">
                No post-study AI Teacher Q&amp;A checks completed yet. Once your child completes a chapter check-in, their mastery score and comprehension strengths appear here automatically.
              </p>
            ) : (
              <div className="space-y-3">
                {room.teacherChecks.map((chk) => (
                  <div
                    key={chk.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-slate-900">
                          {chk.subject} — {chk.chapter}
                        </span>
                        <div className="text-[11px] text-slate-500">
                          {new Date(chk.timestamp).toLocaleString()} · {chk.questionsAnswered} Q&amp;A checks
                        </div>
                      </div>
                      <div
                        className={`px-3 py-1 rounded-lg font-mono text-xs font-bold tabular-nums ${
                          chk.masteryScore >= 75
                            ? 'bg-teal-50 text-teal-800 border border-teal-200'
                            : chk.masteryScore >= 50
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        Mastery: {chk.masteryScore}%
                      </div>
                    </div>
                    <p className="text-xs text-slate-700">{chk.summaryNote}</p>
                    {chk.strengths.length > 0 && (
                      <div className="text-[11px] text-teal-800">
                        <span className="font-semibold">Understood well:</span>{' '}
                        {chk.strengths.join(' · ')}
                      </div>
                    )}
                    {chk.revisionTips.length > 0 && (
                      <div className="text-[11px] text-amber-800">
                        <span className="font-semibold">Needs quick revision:</span>{' '}
                        {chk.revisionTips.join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Logged Study & Focus History */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Focus Camera Sessions ({room.recentSessions.length})
            </h3>
            {room.recentSessions.length === 0 ? (
              <p className="text-xs text-slate-500">
                No completed focus sessions recorded yet today.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">When</th>
                      <th className="py-2 pr-3 font-medium">Subject</th>
                      <th className="py-2 pr-3 font-medium text-right">Focused</th>
                      <th className="py-2 pr-3 font-medium text-right">Sleep Alerts</th>
                      <th className="py-2 pr-3 font-medium text-right">Away Alerts</th>
                      <th className="py-2 font-medium text-right">Focus Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                    {room.recentSessions.map((ses) => (
                      <tr key={ses.id}>
                        <td className="py-2 pr-3 font-sans text-slate-600">
                          {new Date(ses.timestamp).toLocaleDateString()}
                        </td>
                        <td className="py-2 pr-3 font-sans font-medium text-slate-900">
                          {ses.subject}
                        </td>
                        <td className="py-2 pr-3 text-right text-teal-700">
                          {formatMinsSecs(ses.focusedSec)}
                        </td>
                        <td className="py-2 pr-3 text-right text-amber-700">{ses.drowsyAlerts}</td>
                        <td className="py-2 pr-3 text-right text-rose-700">
                          {ses.distractionAlerts}
                        </td>
                        <td className="py-2 text-right font-semibold text-slate-900">
                          {ses.engagementScore}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
