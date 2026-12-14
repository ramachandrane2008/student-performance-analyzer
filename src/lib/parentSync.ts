import {
  FocusSessionLog,
  LiveStudyBeacon,
  ParentEncouragementNote,
  ParentLiveEvent,
  ParentScheduleLineSnapshot,
  ParentSubjectProgress,
  ParentVerdictReport,
  StudentProfile,
  StudyConsistencySnapshot,
  TeacherCheckResult,
  buildStudyConsistencySnapshot,
  getDisplayBoardName,
  predictSchoolPerformance,
} from './boards';

export interface ParentSyncedRoom {
  shareCode: string;
  studentId: string;
  studentName: string;
  boardDisplay: string;
  standard: string;
  schoolName: string;
  beacon: LiveStudyBeacon;
  recentSessions: FocusSessionLog[];
  teacherChecks: TeacherCheckResult[];
  latestParentVerdict?: ParentVerdictReport;
  overallCurrentPct: number;
  projectedFinalPct: number;
  scheduleLines?: ParentScheduleLineSnapshot[];
  subjectProgress?: ParentSubjectProgress[];
  consistencyHeatmap?: StudyConsistencySnapshot;
  liveEvents?: ParentLiveEvent[];
  encouragementNotes?: ParentEncouragementNote[];
  liveFrameDataUrl?: string;
  liveFrameUpdatedAt?: string;
  connectedParents?: number;
  studentOnline?: boolean;
  updatedAt: string;
}

export interface LiveFramePayload {
  dataUrl: string;
  capturedAt: string;
  cameraActive: boolean;
  cameraShareEnabled: boolean;
  beacon?: Partial<LiveStudyBeacon>;
}

const LOCAL_MIRROR_PREFIX = 'spa_parent_room_';

export function buildParentSyncPayload(
  profile: StudentProfile,
  beaconOverride?: Partial<LiveStudyBeacon>,
  extras?: {
    scheduleLines?: ParentScheduleLineSnapshot[];
    liveEvents?: ParentLiveEvent[];
  }
): ParentSyncedRoom {
  const shareCode = (profile.shareCode || 'STUDY1').toUpperCase();
  const prediction = predictSchoolPerformance(profile);
  const boardDisplay = getDisplayBoardName(
    profile.board,
    profile.state,
    profile.customBoard,
    profile.country
  );
  const now = new Date().toISOString();

  const beacon: LiveStudyBeacon = {
    state: beaconOverride?.state || 'idle',
    stateReason:
      beaconOverride?.stateReason ||
      'Student is signed into the study desk. Start Focus Camera for live eye-alertness tracking.',
    eyeOpennessPct: beaconOverride?.eyeOpennessPct ?? 0,
    lookingAtBook: beaconOverride?.lookingAtBook ?? false,
    bookDetected: beaconOverride?.bookDetected ?? false,
    bookFocusPct: beaconOverride?.bookFocusPct ?? 0,
    gazeTarget: beaconOverride?.gazeTarget || 'idle',
    bookFocusMode: beaconOverride?.bookFocusMode || 'book_desk',
    activeSubject:
      beaconOverride?.activeSubject ||
      prediction.dailySchedule[0]?.subject ||
      profile.subjects[0]?.subject ||
      'General Study',
    activeChapter: beaconOverride?.activeChapter || 'Daily Revision Block',
    scheduleStepLabel: beaconOverride?.scheduleStepLabel || 'Schedule Ready',
    sessionFocusedSec: beaconOverride?.sessionFocusedSec ?? 0,
    sessionElapsedSec: beaconOverride?.sessionElapsedSec ?? 0,
    drowsyAlerts: beaconOverride?.drowsyAlerts ?? 0,
    distractionAlerts: beaconOverride?.distractionAlerts ?? 0,
    breakRemainingSec: beaconOverride?.breakRemainingSec ?? 0,
    activeTab: beaconOverride?.activeTab || 'predict',
    activeActivity: beaconOverride?.activeActivity || 'Reviewing Exam Plan & Daily Schedule',
    cameraActive: Boolean(beaconOverride?.cameraActive),
    cameraShareEnabled: beaconOverride?.cameraShareEnabled ?? true,
    updatedAt: now,
  };

  const defaultSchedule: ParentScheduleLineSnapshot[] =
    profile.dailyScheduleBlocks && profile.dailyScheduleBlocks.length > 0
      ? profile.dailyScheduleBlocks.map((b, idx) => ({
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
        }))
      : prediction.dailySchedule.map((b) => ({
          order: b.order,
          subject: b.subject,
          durationMinutes: b.durationMinutes,
          breakMinutes: b.breakMinutes,
          focusGoal: b.focusGoal,
          status: 'pending',
          elapsedSec: 0,
          focusedSec: 0,
          drowsyAlerts: 0,
          distractionAlerts: 0,
        }));

  const subjectProgress: ParentSubjectProgress[] = prediction.subjects.map((s) => ({
    subject: s.subject,
    currentPct: s.currentPct,
    projectedPct: s.projectedPct,
    targetPct: s.targetPct,
    allocatedMinutesPerDay: s.allocatedMinutesPerDay,
    status: s.status,
  }));

  const resolvedScheduleLines =
    extras?.scheduleLines && extras.scheduleLines.length > 0
      ? extras.scheduleLines
      : defaultSchedule;

  const consistencyHeatmap = buildStudyConsistencySnapshot({
    dailyHours: profile.dailyHours,
    focusSessions: profile.focusSessions,
    teacherChecks: profile.teacherChecks,
    scheduleBlocks: profile.dailyScheduleBlocks,
    scheduleLines: resolvedScheduleLines,
    liveBeacon: beacon,
  });

  return {
    shareCode,
    studentId: profile.id,
    studentName: profile.studentName,
    boardDisplay,
    standard: profile.standard,
    schoolName: profile.schoolName || '',
    beacon,
    recentSessions: profile.focusSessions.slice(0, 12),
    teacherChecks: (profile.teacherChecks || []).slice(0, 12),
    latestParentVerdict: profile.latestParentVerdict,
    overallCurrentPct: prediction.overallCurrentPct,
    projectedFinalPct: prediction.projectedFinalPct,
    scheduleLines: resolvedScheduleLines,
    subjectProgress,
    consistencyHeatmap,
    liveEvents: extras?.liveEvents ? extras.liveEvents.slice(0, 30) : undefined,
    updatedAt: now,
  };
}

export function saveLocalMirrorRoom(room: ParentSyncedRoom): void {
  try {
    // Strip live video snapshot & raw audio blobs before caching in localStorage so quota stays safe
    const { liveFrameDataUrl: _omitFrame, encouragementNotes, ...rest } = room;
    const lightweightNotes = encouragementNotes?.map(({ audioDataUrl: _omitAudio, ...n }) => n);
    localStorage.setItem(
      `${LOCAL_MIRROR_PREFIX}${room.shareCode.toUpperCase()}`,
      JSON.stringify({ ...rest, encouragementNotes: lightweightNotes })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readLocalMirrorRoom(code: string): ParentSyncedRoom | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_MIRROR_PREFIX}${code.toUpperCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as ParentSyncedRoom;
  } catch {
    return null;
  }
}

export async function publishParentSync(room: ParentSyncedRoom): Promise<boolean> {
  saveLocalMirrorRoom(room);
  try {
    const res = await fetch('/api/parent-sync/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(room),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchParentSyncedRoom(
  code: string
): Promise<{
  room: ParentSyncedRoom | null;
  source: 'live-server' | 'local-cache' | 'missing';
  error?: string;
}> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return { room: null, source: 'missing', error: 'Please enter a valid 6-character Share Code.' };
  }

  try {
    const res = await fetch(`/api/parent-sync/session/${encodeURIComponent(cleanCode)}`);
    if (res.ok) {
      const data = (await res.json()) as ParentSyncedRoom;
      saveLocalMirrorRoom(data);
      return { room: data, source: 'live-server' };
    }
    const localFallback = readLocalMirrorRoom(cleanCode);
    if (localFallback) {
      return { room: localFallback, source: 'local-cache' };
    }
    const errPayload = await res.json().catch(() => ({}));
    return {
      room: null,
      source: 'missing',
      error:
        typeof errPayload?.error === 'string'
          ? errPayload.error
          : 'Share Code not active yet. Ask the student to open their Study Desk first.',
    };
  } catch {
    const localFallback = readLocalMirrorRoom(cleanCode);
    if (localFallback) {
      return { room: localFallback, source: 'local-cache' };
    }
    return {
      room: null,
      source: 'missing',
      error: 'Unable to reach live sync right now. Check connection and try again.',
    };
  }
}

const PAIRED_DEVICES_KEY = 'spa_parent_saved_devices_v1';

export interface PairedChildDevice {
  shareCode: string;
  studentName: string;
  standard: string;
  boardDisplay: string;
  pairedAt: string;
}

export function loadSavedParentDevices(): PairedChildDevice[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PAIRED_DEVICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PairedChildDevice[];
    return Array.isArray(parsed)
      ? parsed.filter((d) => d && typeof d.shareCode === 'string' && d.shareCode.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function savePairedChildDevice(room: ParentSyncedRoom): PairedChildDevice[] {
  const cleanCode = room.shareCode.trim().toUpperCase();
  const nextEntry: PairedChildDevice = {
    shareCode: cleanCode,
    studentName: room.studentName,
    standard: room.standard,
    boardDisplay: room.boardDisplay,
    pairedAt: new Date().toISOString(),
  };
  const current = loadSavedParentDevices().filter((d) => d.shareCode !== cleanCode);
  const updated = [nextEntry, ...current].slice(0, 10);
  try {
    localStorage.setItem(PAIRED_DEVICES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function removePairedChildDevice(shareCode: string): PairedChildDevice[] {
  const cleanCode = shareCode.trim().toUpperCase();
  const updated = loadSavedParentDevices().filter((d) => d.shareCode !== cleanCode);
  try {
    localStorage.setItem(PAIRED_DEVICES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export async function generateQuickPairingPin(
  shareCode: string
): Promise<{ ok: boolean; pin?: string; expiresAt?: string; error?: string }> {
  try {
    const res = await fetch('/api/parent-sync/pairing-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareCode: shareCode.trim().toUpperCase() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: typeof data?.error === 'string' ? data.error : 'Unable to generate PIN.' };
    }
    return {
      ok: true,
      pin: String(data.pin || ''),
      expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
    };
  } catch {
    return { ok: false, error: 'Server unreachable for Quick PIN generation.' };
  }
}

export async function pairParentDeviceWithCode(
  codeOrPin: string
): Promise<{
  room: ParentSyncedRoom | null;
  source: 'live-server' | 'local-cache' | 'missing';
  resolvedCode?: string;
  viaPin?: boolean;
  error?: string;
}> {
  const clean = codeOrPin.trim().toUpperCase();
  if (!clean) {
    return { room: null, source: 'missing', error: 'Please enter a valid 6-character Share Code or 6-digit Quick PIN.' };
  }

  try {
    const res = await fetch('/api/parent-sync/pair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codeOrPin: clean }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.room) {
      const room = data.room as ParentSyncedRoom;
      saveLocalMirrorRoom(room);
      return {
        room,
        source: 'live-server',
        resolvedCode: room.shareCode,
        viaPin: Boolean(data.viaPin),
      };
    }

    const localFallback = readLocalMirrorRoom(clean);
    if (localFallback) {
      return { room: localFallback, source: 'local-cache', resolvedCode: localFallback.shareCode };
    }

    return {
      room: null,
      source: 'missing',
      error:
        typeof data?.error === 'string'
          ? data.error
          : 'Code not active yet. Ask the student to open their Study Desk first.',
    };
  } catch {
    const localFallback = readLocalMirrorRoom(clean);
    if (localFallback) {
      return { room: localFallback, source: 'local-cache', resolvedCode: localFallback.shareCode };
    }
    return {
      room: null,
      source: 'missing',
      error: 'Unable to reach live sync right now. Check connection and try again.',
    };
  }
}

export async function revokeParentShareCode(code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  try {
    localStorage.removeItem(`${LOCAL_MIRROR_PREFIX}${cleanCode}`);
  } catch {
    // Ignore
  }
  try {
    await fetch(`/api/parent-sync/session/${encodeURIComponent(cleanCode)}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore network failures on best-effort revoke
  }
}

export async function postParentEncouragementNote(
  shareCode: string,
  note: ParentEncouragementNote
): Promise<{ ok: boolean; note?: ParentEncouragementNote; error?: string }> {
  try {
    const res = await fetch('/api/parent-sync/note', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareCode: shareCode.trim().toUpperCase(), note }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : `HTTP ${res.status}`,
      };
    }
    return { ok: true, note: (data?.note as ParentEncouragementNote) || note };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to send note right now.',
    };
  }
}

export async function postLiveFrame(
  shareCode: string,
  frame: LiveFramePayload
): Promise<boolean> {
  try {
    const res = await fetch('/api/parent-sync/frame', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareCode: shareCode.trim().toUpperCase(), ...frame }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function postCameraRequest(
  shareCode: string,
  senderLabel = 'Parent'
): Promise<boolean> {
  try {
    const res = await fetch('/api/parent-sync/camera-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shareCode: shareCode.trim().toUpperCase(),
        senderLabel,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ── Real-Time WebSocket Client for Student <-> Parent Sync ──────────────────
export type SocketConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

export interface ParentSyncSocketCallbacks {
  onStatusChange?: (status: SocketConnectionStatus) => void;
  onInit?: (payload: {
    room: ParentSyncedRoom | null;
    connectedParents: number;
    studentOnline: boolean;
  }) => void;
  onRoomState?: (payload: {
    room: ParentSyncedRoom;
    connectedParents: number;
    studentOnline: boolean;
  }) => void;
  onLiveFrame?: (payload: LiveFramePayload) => void;
  onLiveEvent?: (payload: { event: ParentLiveEvent; updatedAt: string }) => void;
  onEncouragementNote?: (payload: {
    note: ParentEncouragementNote;
    event?: ParentLiveEvent;
    updatedAt: string;
  }) => void;
  onNoteAcknowledged?: (payload: {
    noteId: string;
    acknowledgedAt: string;
    event?: ParentLiveEvent;
    updatedAt: string;
  }) => void;
  onCameraRequest?: (payload: {
    senderLabel: string;
    requestedAt: string;
    event?: ParentLiveEvent;
  }) => void;
  onPresence?: (payload: { connectedParents: number; studentOnline: boolean }) => void;
}

export class ParentSyncSocket {
  private ws: WebSocket | null = null;
  private code = '';
  private role: 'student' | 'parent' = 'parent';
  private callbacks: ParentSyncSocketCallbacks = {};
  private closedByCaller = false;
  private reconnectTimer: number | null = null;
  private reconnectDelayMs = 1000;
  private pendingQueue: string[] = [];

  connect(
    shareCode: string,
    role: 'student' | 'parent',
    callbacks: ParentSyncSocketCallbacks
  ): void {
    const clean = shareCode.trim().toUpperCase();
    if (!clean) return;
    this.disconnect();
    this.closedByCaller = false;
    this.code = clean;
    this.role = role;
    this.callbacks = callbacks;
    this.reconnectDelayMs = 1000;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.closedByCaller || !this.code || typeof window === 'undefined') return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws/parent-sync?code=${encodeURIComponent(
      this.code
    )}&role=${encodeURIComponent(this.role)}`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.reconnectDelayMs = 1000;
        this.callbacks.onStatusChange?.('connected');
        while (this.pendingQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
          const msg = this.pendingQueue.shift();
          if (msg) socket.send(msg);
        }
      };

      socket.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data || '{}')) as {
            type?: string;
            room?: ParentSyncedRoom | null;
            connectedParents?: number;
            studentOnline?: boolean;
            dataUrl?: string;
            capturedAt?: string;
            cameraActive?: boolean;
            cameraShareEnabled?: boolean;
            beacon?: Partial<LiveStudyBeacon>;
            event?: ParentLiveEvent;
            note?: ParentEncouragementNote;
            noteId?: string;
            acknowledgedAt?: string;
            senderLabel?: string;
            requestedAt?: string;
            updatedAt?: string;
          };

          if (msg.type === 'room:init') {
            if (msg.room) saveLocalMirrorRoom(msg.room);
            this.callbacks.onInit?.({
              room: msg.room ?? null,
              connectedParents: msg.connectedParents ?? 0,
              studentOnline: Boolean(msg.studentOnline),
            });
          } else if (msg.type === 'room:state' && msg.room) {
            saveLocalMirrorRoom(msg.room);
            this.callbacks.onRoomState?.({
              room: msg.room,
              connectedParents: msg.connectedParents ?? 0,
              studentOnline: Boolean(msg.studentOnline),
            });
          } else if (msg.type === 'room:frame') {
            this.callbacks.onLiveFrame?.({
              dataUrl: typeof msg.dataUrl === 'string' ? msg.dataUrl : '',
              capturedAt: msg.capturedAt || new Date().toISOString(),
              cameraActive: Boolean(msg.cameraActive),
              cameraShareEnabled: msg.cameraShareEnabled ?? true,
              beacon: msg.beacon,
            });
          } else if (msg.type === 'room:event' && msg.event) {
            this.callbacks.onLiveEvent?.({
              event: msg.event,
              updatedAt: msg.updatedAt || new Date().toISOString(),
            });
          } else if (msg.type === 'room:note' && msg.note) {
            this.callbacks.onEncouragementNote?.({
              note: msg.note,
              event: msg.event,
              updatedAt: msg.updatedAt || new Date().toISOString(),
            });
          } else if (msg.type === 'room:note-ack' && msg.noteId) {
            this.callbacks.onNoteAcknowledged?.({
              noteId: msg.noteId,
              acknowledgedAt: msg.acknowledgedAt || new Date().toISOString(),
              event: msg.event,
              updatedAt: msg.updatedAt || new Date().toISOString(),
            });
          } else if (msg.type === 'room:camera-request') {
            this.callbacks.onCameraRequest?.({
              senderLabel: msg.senderLabel || 'Parent',
              requestedAt: msg.requestedAt || new Date().toISOString(),
              event: msg.event,
            });
          } else if (msg.type === 'room:presence') {
            this.callbacks.onPresence?.({
              connectedParents: msg.connectedParents ?? 0,
              studentOnline: Boolean(msg.studentOnline),
            });
          }
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onclose = () => {
        this.ws = null;
        if (this.closedByCaller) {
          this.callbacks.onStatusChange?.('disconnected');
          return;
        }
        this.callbacks.onStatusChange?.('reconnecting');
        this.scheduleReconnect();
      };

      socket.onerror = () => {
        // Error leads to onclose, which triggers backoff reconnect
      };
    } catch {
      this.callbacks.onStatusChange?.('reconnecting');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.closedByCaller || this.reconnectTimer !== null) return;
    const wait = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(8000, Math.round(this.reconnectDelayMs * 1.8));
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, wait);
  }

  private sendRaw(payload: Record<string, unknown>, queueIfOffline = true): boolean {
    const serialized = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(serialized);
      return true;
    }
    if (queueIfOffline) {
      if (this.pendingQueue.length >= 12) this.pendingQueue.shift();
      this.pendingQueue.push(serialized);
    }
    return false;
  }

  sendRoomState(room: ParentSyncedRoom): void {
    saveLocalMirrorRoom(room);
    this.sendRaw({ type: 'room:state', room }, true);
  }

  sendLiveFrame(frame: LiveFramePayload): boolean {
    // Live frames are ephemeral; drop if socket is closed instead of queueing stale frames
    return this.sendRaw({ type: 'room:frame', ...frame }, false);
  }

  sendLiveEvent(event: ParentLiveEvent): void {
    this.sendRaw({ type: 'room:event', event }, true);
  }

  sendEncouragementNote(note: ParentEncouragementNote): void {
    this.sendRaw({ type: 'room:note', note }, true);
  }

  sendNoteAcknowledgement(noteId: string, acknowledgedAt = new Date().toISOString()): void {
    this.sendRaw({ type: 'room:note-ack', noteId, acknowledgedAt }, true);
  }

  sendCameraRequest(senderLabel = 'Parent'): boolean {
    return this.sendRaw(
      {
        type: 'room:camera-request',
        senderLabel,
        requestedAt: new Date().toISOString(),
      },
      true
    );
  }

  disconnect(): void {
    this.closedByCaller = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.pendingQueue = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
    this.callbacks.onStatusChange?.('disconnected');
  }
}
