import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const ENABLE_PARENT_CAMERA = process.env.ENABLE_PARENT_CAMERA === 'true';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsClient: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
}

let hydrogenQuotaCooldownUntil = 0;
let ttsQuotaCooldownUntil = 0;

function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota')
  );
}

function extractReadableError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini request failed.');
  if (isQuotaExceededError(err)) {
    return {
      status: 429,
      message:
        'Free Tier AI quota was reached for now. Please check your key/plan in Settings > Secrets, retry shortly, or use Offline Search / Offline Chapter Prompt.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message:
        'The AI model is temporarily experiencing high demand. Please retry in a few seconds.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in Settings > Secrets.',
    };
  }
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw);
    const code = Number(parsed?.error?.code) || 502;
    const msg =
      typeof parsed?.error?.message === 'string'
        ? parsed.error.message.split('\n')[0]
        : raw;
    return { status: code >= 400 && code < 600 ? code : 502, message: msg };
  } catch {
    return { status: 502, message: raw.slice(0, 220) };
  }
}

function parseGeminiJson(rawText: string | undefined): Record<string, unknown> {
  const trimmed = (rawText ?? '{}').trim();
  const stripped = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(stripped || '{}') as Record<string, unknown>;
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('ECONNRESET') ||
    msg.includes('fetch failed')
  );
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  options: {
    contents: unknown;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  const skipHydrogen = Date.now() < hydrogenQuotaCooldownUntil;
  const attempts: Array<{ model: string; useLowThinking: boolean; delayMs: number }> = skipHydrogen
    ? [
        { model: 'gemini-3.5-flash-lite', useLowThinking: false, delayMs: 0 },
        { model: 'gemini-3.5-flash-lite', useLowThinking: false, delayMs: 650 },
      ]
    : [
        { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 0 },
        { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 650 },
        { model: 'gemini-3.5-flash-lite', useLowThinking: false, delayMs: 250 },
      ];

  let lastErr: unknown = null;
  let abortedHydrogenQuota = false;

  for (const attempt of attempts) {
    if (abortedHydrogenQuota && attempt.model === 'gemini-4-hydrogen') {
      continue;
    }
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      const config: Record<string, unknown> = {
        systemInstruction: options.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: options.responseSchema,
      };
      if (attempt.useLowThinking) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      return await ai.models.generateContent({
        model: attempt.model,
        contents: options.contents as never,
        config: config as never,
      });
    } catch (err) {
      lastErr = err;
      if (isQuotaExceededError(err)) {
        if (attempt.model === 'gemini-4-hydrogen') {
          hydrogenQuotaCooldownUntil = Date.now() + 30 * 60 * 1000;
          abortedHydrogenQuota = true;
          console.info(
            '[AI] Primary model quota reached; switching cleanly to gemini-3.5-flash-lite.'
          );
          continue;
        }
        throw err;
      }
      if (!isRetryableError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));
  app.use(
    '/mediapipe-wasm',
    express.static(path.join(process.cwd(), 'node_modules/@mediapipe/tasks-vision/wasm'), {
      maxAge: '1d',
    })
  );

  app.post('/api/doubt-solve', async (req, res) => {
    try {
      const {
        question,
        subject,
        chapter,
        standard,
        board,
        state,
        areaLocality,
        city,
        schoolName,
        studentName,
        weakSubjects,
        subjectsSummary,
        avgFocusScore,
        chapterContent,
        imageBase64,
        imageMimeType,
        previousTurns = [],
      } = req.body ?? {};

      const cleanQuestion = typeof question === 'string' ? question.trim() : '';
      const hasAttachment =
        typeof imageBase64 === 'string' &&
        imageBase64.length > 0 &&
        typeof imageMimeType === 'string' &&
        imageMimeType.startsWith('image/');

      if (!cleanQuestion && !hasAttachment) {
        return res
          .status(400)
          .json({ error: 'Please enter a question or attach a textbook page photo/PDF.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured in Settings > Secrets yet. You can add the key there or use Offline Chapter Search.',
        });
      }

      const safeContent =
        typeof chapterContent === 'string' ? chapterContent.slice(0, 14000) : '';

      const historySnippet = Array.isArray(previousTurns)
        ? previousTurns
            .slice(-6)
            .map(
              (t: { role?: string; text?: string }) =>
                `${t.role === 'teacher' ? 'Tutor' : 'Student'}: ${String(t.text || '').slice(0, 500)}`
            )
            .join('\n')
        : '';

      const systemInstruction = [
        'You are a warm, personalized AI Study Agent & Academic Tutor inside a multi-turn doubt chat.',
        'Always respond strictly in clear, natural English.',
        'Avoid raw markdown asterisks or hash symbols so explanations read cleanly both on screen and when read aloud.',
        'You already know the logged-in student profile, board, state, school, current marks, weakest subjects, and focus score—tailor explanations to their level automatically.',
        'Always ground your solution in the active textbook chapter notes, prior conversation turns, and any uploaded textbook photo or scanned PDF page.',
        'If the student is answering the previous quick practice check or asking a follow-up question ("explain simpler", "why", "check my answer"), respond directly to that turn instead of repeating from scratch.',
      ].join(' ');

      const promptText = [
        studentName ? `Student Name: ${String(studentName)}` : '',
        `Board: ${String(board || 'Global')}`,
        state ? `State / Region: ${String(state)}` : '',
        areaLocality || city
          ? `Area / City: ${[areaLocality, city].filter(Boolean).join(', ')}`
          : '',
        schoolName ? `School / College: ${String(schoolName)}` : '',
        `Class / Standard: ${String(standard || 'General')}`,
        subjectsSummary ? `Current Subject Marks: ${String(subjectsSummary)}` : '',
        weakSubjects ? `Priority / Weak Subjects: ${String(weakSubjects)}` : '',
        avgFocusScore !== null && avgFocusScore !== undefined
          ? `Recent Camera Focus Score: ${String(avgFocusScore)}%`
          : '',
        `Active Subject: ${String(subject || 'General')}`,
        `Chapter / Book Context: ${String(chapter || 'Selected Chapter')}`,
        safeContent ? `\nTextbook / Chapter Content:\n${safeContent}` : '',
        historySnippet ? `\nPrevious Doubt Chat Turns:\n${historySnippet}` : '',
        `\nCurrent Student Message:\n${cleanQuestion || 'Please explain the key concepts and problems shown on this attached textbook page.'}`,
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (hasAttachment) {
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: imageBase64,
          },
        });
      }
      parts.push({ text: promptText });

      const response = await generateContentWithRetry(ai, {
        contents: { parts },
        systemInstruction,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            diagnosis: {
              type: Type.STRING,
              description: 'Short 1-line concept diagnosis or feedback on the student message.',
            },
            explanation: {
              type: Type.STRING,
              description: 'Clear step-by-step explanation or solved answer grounded in the chapter/image.',
            },
            howToStudy: {
              type: Type.STRING,
              description: 'Practical tip on how to master or apply this idea in exams.',
            },
            memorySteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 crisp takeaways, formulas, or memory steps.',
            },
            practiceCheck: {
              type: Type.STRING,
              description: 'One short follow-up self-check question the student can reply to right in chat.',
            },
            suggestedFollowUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 short follow-up question prompts the student can tap next.',
            },
          },
          required: [
            'diagnosis',
            'explanation',
            'howToStudy',
            'memorySteps',
            'practiceCheck',
            'suggestedFollowUps',
          ],
        },
      });

      const parsed = parseGeminiJson(response.text);
      return res.json({
        source: 'gemini',
        ...parsed,
      });
    } catch (err: unknown) {
      const { status, message } = extractReadableError(err);
      console.error('Error in /api/doubt-solve:', message);
      return res.status(status).json({ error: message });
    }
  });

  // ── Auto-Generate Missing Textbook Chapter Notes ─────────────────────────
  app.post('/api/generate-chapter-notes', async (req, res) => {
    try {
      const { subject, chapterTopic, standard, board, state, studentName } = req.body ?? {};
      const cleanTopic = typeof chapterTopic === 'string' ? chapterTopic.trim() : '';
      const cleanSubject = typeof subject === 'string' ? subject.trim() : 'General';
      if (!cleanTopic) {
        return res
          .status(400)
          .json({ error: 'Please enter a chapter or topic name to generate study notes.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets yet.',
        });
      }

      const systemInstruction = [
        'You are an expert school textbook author and curriculum designer.',
        'Always write in clear, student-friendly English matched strictly to the requested education board, state syllabus, and class standard.',
        'Avoid markdown asterisks or hash headers so text displays cleanly in a textbook reader and reads clearly aloud.',
      ].join(' ');

      const prompt = [
        studentName ? `Student: ${String(studentName)}` : '',
        `Board: ${String(board || 'CBSE')}${state ? ` (${String(state)})` : ''}`,
        `Class / Standard: ${String(standard || 'Class 10')}`,
        `Subject: ${cleanSubject}`,
        `Missing Chapter / Topic to Generate: ${cleanTopic}`,
        'Generate structured, board-aligned textbook study notes covering core definitions, key laws/formulas, worked intuition, and exam tips.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateContentWithRetry(ai, {
        contents: prompt,
        systemInstruction,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            chapterTitle: {
              type: Type.STRING,
              description: 'Clean chapter title formatted for the textbook shelf.',
            },
            summary: {
              type: Type.STRING,
              description: 'Concise 1-sentence chapter overview.',
            },
            content: {
              type: Type.STRING,
              description:
                'Detailed, well-organized study notes (250-400 words) with key concepts, formulas/rules, and worked explanation.',
            },
            keyFormulas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 essential formulas, rules, or definitions.',
            },
            examTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 board exam scoring tips and common mistakes to avoid.',
            },
          },
          required: ['chapterTitle', 'summary', 'content', 'keyFormulas', 'examTips'],
        },
      });

      const parsed = parseGeminiJson(response.text);
      return res.json(parsed);
    } catch (err: unknown) {
      const { status, message } = extractReadableError(err);
      console.error('Error in /api/generate-chapter-notes:', message);
      return res.status(status).json({ error: message });
    }
  });

  // ── Cross-Device Parent Portal Sync Store & Real-Time WebSocket Relay ────
  interface StoredParentRoom {
    shareCode: string;
    studentId: string;
    studentName: string;
    boardDisplay: string;
    standard: string;
    schoolName: string;
    beacon: Record<string, unknown>;
    recentSessions: unknown[];
    teacherChecks: unknown[];
    latestParentVerdict?: Record<string, unknown>;
    overallCurrentPct: number;
    projectedFinalPct: number;
    scheduleLines?: unknown[];
    subjectProgress?: unknown[];
    consistencyHeatmap?: Record<string, unknown>;
    liveEvents?: Array<Record<string, unknown>>;
    encouragementNotes?: Array<Record<string, unknown>>;
    liveFrameDataUrl?: string;
    liveFrameUpdatedAt?: string;
    connectedParents?: number;
    studentOnline?: boolean;
    updatedAt: string;
    expiresAtMs: number;
  }

  interface RoomSubscriber {
    ws: WebSocket;
    role: 'student' | 'parent';
  }

  const parentRooms = new Map<string, StoredParentRoom>();
  const roomSubscribers = new Map<string, Set<RoomSubscriber>>();
  const pairingPins = new Map<string, { shareCode: string; expiresAtMs: number }>();
  const failedLookupByIp = new Map<string, { count: number; resetAtMs: number }>();
  const ROOM_TTL_MS = 48 * 60 * 60 * 1000;
  const PIN_TTL_MS = 10 * 60 * 1000;
  const ROOMS_CACHE_FILE = path.join(os.tmpdir(), 'spa-parent-rooms-v1.json');
  let persistTimer: ReturnType<typeof setTimeout> | null = null;

  function loadPersistedRooms() {
    try {
      if (!fs.existsSync(ROOMS_CACHE_FILE)) return;
      const raw = fs.readFileSync(ROOMS_CACHE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoredParentRoom[];
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      for (const r of parsed) {
        if (r && typeof r.shareCode === 'string' && Number(r.expiresAtMs) > now) {
          parentRooms.set(r.shareCode.toUpperCase(), {
            ...r,
            connectedParents: 0,
            studentOnline: false,
            liveFrameDataUrl: undefined,
          });
        }
      }
    } catch {
      // Ignore corrupt cache file
    }
  }

  function schedulePersistRooms() {
    if (persistTimer) return;
    persistTimer = setTimeout(() => {
      persistTimer = null;
      try {
        const now = Date.now();
        const serializable: StoredParentRoom[] = [];
        for (const room of parentRooms.values()) {
          if (room.expiresAtMs > now) {
            const { liveFrameDataUrl: _omitFrame, ...rest } = room;
            serializable.push(rest);
          }
        }
        fs.writeFileSync(ROOMS_CACHE_FILE, JSON.stringify(serializable), 'utf8');
      } catch {
        // Ignore disk write failure
      }
    }, 1000);
  }

  loadPersistedRooms();

  function getClientIp(req: express.Request): string {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) {
      return fwd.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  function checkRateLimit(ip: string): { limited: boolean; retryAfterSec: number } {
    const now = Date.now();
    const entry = failedLookupByIp.get(ip);
    if (!entry || entry.resetAtMs < now) {
      return { limited: false, retryAfterSec: 0 };
    }
    if (entry.count >= 15) {
      return { limited: true, retryAfterSec: Math.max(1, Math.ceil((entry.resetAtMs - now) / 1000)) };
    }
    return { limited: false, retryAfterSec: 0 };
  }

  function recordFailedLookup(ip: string) {
    const now = Date.now();
    const entry = failedLookupByIp.get(ip);
    if (!entry || entry.resetAtMs < now) {
      failedLookupByIp.set(ip, { count: 1, resetAtMs: now + 2 * 60 * 1000 });
    } else {
      entry.count += 1;
    }
  }

  function resetFailedLookup(ip: string) {
    failedLookupByIp.delete(ip);
  }

  function resolveCodeOrPin(input: string): { shareCode: string; viaPin: boolean; pinExpired?: boolean } {
    const clean = input.trim().toUpperCase();
    if (/^\d{6}$/.test(clean)) {
      const pinEntry = pairingPins.get(clean);
      if (pinEntry) {
        if (pinEntry.expiresAtMs < Date.now()) {
          pairingPins.delete(clean);
          return { shareCode: '', viaPin: true, pinExpired: true };
        }
        return { shareCode: pinEntry.shareCode, viaPin: true };
      }
    }
    return { shareCode: clean, viaPin: false };
  }

  function pruneExpiredRooms() {
    const now = Date.now();
    for (const [code, room] of parentRooms.entries()) {
      if (room.expiresAtMs < now) {
        parentRooms.delete(code);
      }
    }
    for (const [pin, entry] of pairingPins.entries()) {
      if (entry.expiresAtMs < now) {
        pairingPins.delete(pin);
      }
    }
    if (parentRooms.size > 500) {
      const oldest = Array.from(parentRooms.keys()).slice(0, parentRooms.size - 500);
      for (const k of oldest) parentRooms.delete(k);
    }
  }

  function getRoomPresence(code: string): { connectedParents: number; studentOnline: boolean } {
    const subs = roomSubscribers.get(code);
    if (!subs || subs.size === 0) {
      return { connectedParents: 0, studentOnline: false };
    }
    let connectedParents = 0;
    let studentOnline = false;
    for (const sub of subs) {
      if (sub.ws.readyState !== WebSocket.OPEN) continue;
      if (sub.role === 'parent') connectedParents += 1;
      if (sub.role === 'student') studentOnline = true;
    }
    return { connectedParents, studentOnline };
  }

  function broadcastToRoom(
    code: string,
    payload: Record<string, unknown>,
    options?: { excludeWs?: WebSocket; onlyRole?: 'student' | 'parent' }
  ) {
    const subs = roomSubscribers.get(code);
    if (!subs || subs.size === 0) return;
    const message = JSON.stringify(payload);
    for (const sub of subs) {
      if (sub.ws.readyState !== WebSocket.OPEN) continue;
      if (options?.excludeWs && sub.ws === options.excludeWs) continue;
      if (options?.onlyRole && sub.role !== options.onlyRole) continue;
      sub.ws.send(message);
    }
  }

  function mergeRoomUpdate(rawCode: string, body: Record<string, unknown>): StoredParentRoom {
    const existing = parentRooms.get(rawCode);
    const incomingBeacon =
      typeof body.beacon === 'object' && body.beacon !== null
        ? (body.beacon as Record<string, unknown>)
        : {};
    const mergedBeacon: Record<string, unknown> = {
      ...(existing?.beacon || {}),
      ...incomingBeacon,
    };

    const cameraActive =
      typeof mergedBeacon.cameraActive === 'boolean'
        ? mergedBeacon.cameraActive
        : mergedBeacon.state !== 'idle' && mergedBeacon.state !== 'offline';
    const cameraShareEnabled = mergedBeacon.cameraShareEnabled !== false;
    const incomingFrame =
      typeof body.liveFrameDataUrl === 'string' && body.liveFrameDataUrl.startsWith('data:image/')
        ? body.liveFrameDataUrl.slice(0, 260000)
        : undefined;

    const liveFrameDataUrl =
      !cameraActive || !cameraShareEnabled
        ? undefined
        : incomingFrame ?? existing?.liveFrameDataUrl;

    const incomingEvents = Array.isArray(body.liveEvents)
      ? (body.liveEvents as Array<Record<string, unknown>>)
      : undefined;
    const mergedEvents = incomingEvents
      ? incomingEvents.slice(0, 30)
      : existing?.liveEvents || [];

    const presence = getRoomPresence(rawCode);
    const nowIso = new Date().toISOString();

    const room: StoredParentRoom = {
      shareCode: rawCode,
      studentId: String(body.studentId || existing?.studentId || '').slice(0, 64),
      studentName: String(body.studentName || existing?.studentName || 'Student').slice(0, 80),
      boardDisplay: String(body.boardDisplay || existing?.boardDisplay || '').slice(0, 100),
      standard: String(body.standard || existing?.standard || '').slice(0, 50),
      schoolName: String(body.schoolName ?? existing?.schoolName ?? '').slice(0, 100),
      beacon: mergedBeacon,
      recentSessions: Array.isArray(body.recentSessions)
        ? body.recentSessions.slice(0, 15)
        : existing?.recentSessions || [],
      teacherChecks: Array.isArray(body.teacherChecks)
        ? body.teacherChecks.slice(0, 15)
        : existing?.teacherChecks || [],
      latestParentVerdict:
        typeof body.latestParentVerdict === 'object' && body.latestParentVerdict !== null
          ? (body.latestParentVerdict as Record<string, unknown>)
          : existing?.latestParentVerdict,
      overallCurrentPct: Number(body.overallCurrentPct ?? existing?.overallCurrentPct ?? 0) || 0,
      projectedFinalPct: Number(body.projectedFinalPct ?? existing?.projectedFinalPct ?? 0) || 0,
      scheduleLines: Array.isArray(body.scheduleLines)
        ? body.scheduleLines.slice(0, 20)
        : existing?.scheduleLines || [],
      subjectProgress: Array.isArray(body.subjectProgress)
        ? body.subjectProgress.slice(0, 20)
        : existing?.subjectProgress || [],
      consistencyHeatmap:
        typeof body.consistencyHeatmap === 'object' && body.consistencyHeatmap !== null
          ? (body.consistencyHeatmap as Record<string, unknown>)
          : existing?.consistencyHeatmap,
      liveEvents: mergedEvents,
      encouragementNotes: Array.isArray(body.encouragementNotes)
        ? (body.encouragementNotes as Array<Record<string, unknown>>).slice(0, 20)
        : existing?.encouragementNotes || [],
      liveFrameDataUrl,
      liveFrameUpdatedAt:
        typeof body.liveFrameUpdatedAt === 'string'
          ? body.liveFrameUpdatedAt
          : liveFrameDataUrl
          ? existing?.liveFrameUpdatedAt || nowIso
          : undefined,
      connectedParents: presence.connectedParents,
      studentOnline: presence.studentOnline,
      updatedAt: nowIso,
      expiresAtMs: Date.now() + ROOM_TTL_MS,
    };

    parentRooms.set(rawCode, room);
    schedulePersistRooms();
    return room;
  }

  function applyLiveFrameToRoom(rawCode: string, payload: Record<string, unknown>) {
    const cameraActive = Boolean(payload.cameraActive);
    const cameraShareEnabled = payload.cameraShareEnabled !== false;
    const cleanFrame =
      cameraActive &&
      cameraShareEnabled &&
      typeof payload.dataUrl === 'string' &&
      payload.dataUrl.startsWith('data:image/')
        ? payload.dataUrl.slice(0, 260000)
        : '';
    const capturedAt =
      typeof payload.capturedAt === 'string' ? payload.capturedAt : new Date().toISOString();
    const beaconPatch =
      typeof payload.beacon === 'object' && payload.beacon !== null
        ? (payload.beacon as Record<string, unknown>)
        : undefined;

    const room = parentRooms.get(rawCode);
    if (room) {
      room.liveFrameDataUrl = cleanFrame || undefined;
      room.liveFrameUpdatedAt = cleanFrame ? capturedAt : undefined;
      room.beacon = {
        ...room.beacon,
        ...(beaconPatch || {}),
        cameraActive,
        cameraShareEnabled,
        updatedAt: capturedAt,
      };
      room.updatedAt = capturedAt;
      room.expiresAtMs = Date.now() + ROOM_TTL_MS;
    }

    return {
      cleanFrame,
      capturedAt,
      cameraActive,
      cameraShareEnabled,
      beacon: beaconPatch,
    };
  }

  function applyCameraRequestToRoom(rawCode: string, senderLabelRaw: unknown) {
    const senderLabel = String(senderLabelRaw || 'Parent').trim().slice(0, 60) || 'Parent';
    const requestedAt = new Date().toISOString();
    const evt: Record<string, unknown> = {
      id: `evt_camreq_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: requestedAt,
      type: 'camera_toggle',
      title: `${senderLabel} Requested Live Camera View`,
      detail: 'Parent asked the student to enable or resume live desk camera video.',
      severity: 'info',
    };
    const room = parentRooms.get(rawCode);
    if (room) {
      const existingEvents = room.liveEvents || [];
      room.liveEvents = [evt, ...existingEvents].slice(0, 30);
      room.updatedAt = requestedAt;
      room.expiresAtMs = Date.now() + ROOM_TTL_MS;
    }
    return { senderLabel, requestedAt, evt };
  }

  app.post('/api/parent-sync/publish', (req, res) => {
    try {
      pruneExpiredRooms();
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawCode = typeof body.shareCode === 'string' ? body.shareCode.trim().toUpperCase() : '';
      if (!/^[A-Z0-9]{4,10}$/.test(rawCode)) {
        return res.status(400).json({ error: 'Invalid 4-10 character Share Code.' });
      }

      const room = mergeRoomUpdate(rawCode, body);
      const presence = getRoomPresence(rawCode);
      broadcastToRoom(rawCode, {
        type: 'room:state',
        room,
        ...presence,
      });
      return res.json({ ok: true, shareCode: rawCode, updatedAt: room.updatedAt });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to publish parent sync.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/parent-sync/frame', (req, res) => {
    if (!ENABLE_PARENT_CAMERA) {
      return res.status(403).json({
        error: 'Parent live camera streaming is disabled by server security policy (ENABLE_PARENT_CAMERA=false).',
      });
    }
    try {
      pruneExpiredRooms();
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawCode = typeof body.shareCode === 'string' ? body.shareCode.trim().toUpperCase() : '';
      if (!/^[A-Z0-9]{4,10}$/.test(rawCode)) {
        return res.status(400).json({ error: 'Invalid 4-10 character Share Code.' });
      }

      const applied = applyLiveFrameToRoom(rawCode, body);
      broadcastToRoom(
        rawCode,
        {
          type: 'room:frame',
          dataUrl: applied.cleanFrame,
          capturedAt: applied.capturedAt,
          cameraActive: applied.cameraActive,
          cameraShareEnabled: applied.cameraShareEnabled,
          beacon: applied.beacon,
        },
        { onlyRole: 'parent' }
      );
      return res.json({ ok: true, capturedAt: applied.capturedAt });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to relay live camera frame.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/parent-sync/camera-request', (req, res) => {
    if (!ENABLE_PARENT_CAMERA) {
      return res.status(403).json({
        error: 'Parent live camera requests are disabled by server security policy (ENABLE_PARENT_CAMERA=false).',
      });
    }
    try {
      pruneExpiredRooms();
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawCode = typeof body.shareCode === 'string' ? body.shareCode.trim().toUpperCase() : '';
      if (!/^[A-Z0-9]{4,10}$/.test(rawCode)) {
        return res.status(400).json({ error: 'Invalid Share Code.' });
      }
      const { senderLabel, requestedAt, evt } = applyCameraRequestToRoom(rawCode, body.senderLabel);
      broadcastToRoom(
        rawCode,
        {
          type: 'room:camera-request',
          senderLabel,
          requestedAt,
          event: evt,
        },
        { onlyRole: 'student' }
      );
      broadcastToRoom(rawCode, {
        type: 'room:event',
        event: evt,
        updatedAt: requestedAt,
      });
      return res.json({ ok: true, requestedAt });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to request live camera.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/parent-sync/pairing-pin', (req, res) => {
    try {
      pruneExpiredRooms();
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawCode = typeof body.shareCode === 'string' ? body.shareCode.trim().toUpperCase() : '';
      if (!/^[A-Z0-9]{4,10}$/.test(rawCode)) {
        return res.status(400).json({ error: 'Invalid Share Code.' });
      }
      // Revoke older PINs pointing to same shareCode
      for (const [existingPin, entry] of pairingPins.entries()) {
        if (entry.shareCode === rawCode) pairingPins.delete(existingPin);
      }
      let pin = '';
      for (let i = 0; i < 8; i += 1) {
        const candidate = String(crypto.randomInt(100000, 1000000));
        if (!pairingPins.has(candidate)) {
          pin = candidate;
          break;
        }
      }
      if (!pin) pin = String(crypto.randomInt(100000, 1000000));
      const expiresAtMs = Date.now() + PIN_TTL_MS;
      pairingPins.set(pin, { shareCode: rawCode, expiresAtMs });
      return res.json({
        ok: true,
        pin,
        shareCode: rawCode,
        expiresAt: new Date(expiresAtMs).toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate pairing PIN.';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/parent-sync/pair', (req, res) => {
    pruneExpiredRooms();
    const ip = getClientIp(req);
    const limit = checkRateLimit(ip);
    if (limit.limited) {
      return res.status(429).json({
        error: `Too many invalid pairing attempts. Wait ${limit.retryAfterSec}s before trying again.`,
      });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const input = String(body.codeOrPin || body.code || '').trim().toUpperCase();
    const resolved = resolveCodeOrPin(input);
    if (resolved.pinExpired) {
      recordFailedLookup(ip);
      return res.status(410).json({
        error: 'This 10-minute Quick PIN has expired. Ask the student for a fresh PIN or Share Code.',
      });
    }
    if (!/^[A-Z0-9]{4,10}$/.test(resolved.shareCode)) {
      recordFailedLookup(ip);
      return res.status(400).json({ error: 'Please enter a valid 6-character Share Code or 6-digit Quick PIN.' });
    }

    const found = parentRooms.get(resolved.shareCode);
    if (!found) {
      recordFailedLookup(ip);
      return res.status(404).json({
        error: 'Code not active on live server yet. Ask the student to open their Study Desk once.',
      });
    }

    resetFailedLookup(ip);
    const presence = getRoomPresence(resolved.shareCode);
    return res.json({
      ok: true,
      viaPin: resolved.viaPin,
      shareCode: resolved.shareCode,
      room: { ...found, ...presence },
    });
  });

  app.get('/api/parent-sync/session/:code', (req, res) => {
    pruneExpiredRooms();
    const ip = getClientIp(req);
    const limit = checkRateLimit(ip);
    if (limit.limited) {
      return res.status(429).json({
        error: `Too many invalid code attempts. Wait ${limit.retryAfterSec}s and try again.`,
      });
    }

    const resolved = resolveCodeOrPin(String(req.params.code || ''));
    if (resolved.pinExpired) {
      recordFailedLookup(ip);
      return res.status(410).json({
        error: 'This 10-minute Quick PIN expired. Ask the student for a fresh PIN or Share Code.',
      });
    }
    if (!/^[A-Z0-9]{4,10}$/.test(resolved.shareCode)) {
      recordFailedLookup(ip);
      return res.status(400).json({ error: 'Please enter a valid 6-character Share Code or 6-digit PIN.' });
    }
    const found = parentRooms.get(resolved.shareCode);
    if (!found) {
      recordFailedLookup(ip);
      return res.status(404).json({
        error: 'Share Code not found on live server yet. Ask the student to open their Study Desk first.',
      });
    }
    resetFailedLookup(ip);
    const presence = getRoomPresence(resolved.shareCode);
    return res.json({ ...found, ...presence });
  });

  app.delete('/api/parent-sync/session/:code', (req, res) => {
    const rawCode = String(req.params.code || '').trim().toUpperCase();
    parentRooms.delete(rawCode);
    for (const [pin, entry] of pairingPins.entries()) {
      if (entry.shareCode === rawCode) pairingPins.delete(pin);
    }
    schedulePersistRooms();
    return res.json({ ok: true });
  });

  function sanitizeEncouragementNote(rawNote: Record<string, unknown>): Record<string, unknown> {
    const id = String(rawNote.id || `note_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 80);
    const mode = rawNote.mode === 'audio' ? 'audio' : 'text';
    const text = String(rawNote.text || '').trim().slice(0, 500);
    const senderLabel = String(rawNote.senderLabel || 'Parent').trim().slice(0, 60);
    const rawAudio =
      typeof rawNote.audioDataUrl === 'string' && rawNote.audioDataUrl.startsWith('data:audio/')
        ? rawNote.audioDataUrl.slice(0, 480000)
        : undefined;
    return {
      id,
      timestamp: typeof rawNote.timestamp === 'string' ? rawNote.timestamp : new Date().toISOString(),
      senderLabel: senderLabel || 'Parent',
      mode: rawAudio ? 'audio' : mode,
      text: text || (rawAudio ? 'Voice encouragement note from Parent' : 'Keep going!'),
      speakAloud: Boolean(rawNote.speakAloud),
      audioDataUrl: rawAudio,
      durationSec: typeof rawNote.durationSec === 'number' ? Math.max(0, Math.min(60, Math.round(rawNote.durationSec))) : undefined,
      acknowledgedAt: typeof rawNote.acknowledgedAt === 'string' ? rawNote.acknowledgedAt : undefined,
    };
  }

  function applyEncouragementNoteToRoom(rawCode: string, safeNote: Record<string, unknown>) {
    const room = parentRooms.get(rawCode);
    const nowIso = new Date().toISOString();
    const evt: Record<string, unknown> = {
      id: `evt_note_${String(safeNote.id)}`,
      timestamp: nowIso,
      type: 'parent_note',
      title:
        safeNote.mode === 'audio'
          ? 'Parent Sent Voice Encouragement'
          : 'Parent Sent Encouragement Note',
      detail: String(safeNote.text || '').slice(0, 140),
      severity: 'good',
    };
    if (room) {
      const existingNotes = room.encouragementNotes || [];
      if (!existingNotes.some((n) => n.id === safeNote.id)) {
        room.encouragementNotes = [safeNote, ...existingNotes].slice(0, 20);
      }
      const existingEvents = room.liveEvents || [];
      if (!existingEvents.some((e) => e.id === evt.id)) {
        room.liveEvents = [evt, ...existingEvents].slice(0, 30);
      }
      room.updatedAt = nowIso;
      room.expiresAtMs = Date.now() + ROOM_TTL_MS;
    }
    return { evt, updatedAt: nowIso };
  }

  app.post('/api/parent-sync/note', (req, res) => {
    try {
      pruneExpiredRooms();
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawCode = typeof body.shareCode === 'string' ? body.shareCode.trim().toUpperCase() : '';
      if (!/^[A-Z0-9]{4,10}$/.test(rawCode)) {
        return res.status(400).json({ error: 'Invalid Share Code.' });
      }
      if (!body.note || typeof body.note !== 'object') {
        return res.status(400).json({ error: 'Encouragement note payload is required.' });
      }
      const safeNote = sanitizeEncouragementNote(body.note as Record<string, unknown>);
      const { evt, updatedAt } = applyEncouragementNoteToRoom(rawCode, safeNote);
      broadcastToRoom(rawCode, {
        type: 'room:note',
        note: safeNote,
        event: evt,
        updatedAt,
      });
      return res.json({ ok: true, note: safeNote, updatedAt });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to send encouragement note.';
      return res.status(500).json({ error: msg });
    }
  });

  // ── Human-Like AI Teacher & Post-Study Q&A Verification ──────────────────
  app.post('/api/teacher-session', async (req, res) => {
    try {
      const {
        action = 'start_lesson',
        studentName,
        board,
        standard,
        subject,
        chapter,
        chapterContent,
        imageBase64,
        imageMimeType,
        teacherLanguage = 'english',
        questionIndex = 1,
        totalQuestions = 4,
        currentQuestion = '',
        studentAnswer = '',
        previousTurns = [],
      } = req.body ?? {};

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets yet.',
        });
      }

      const isHinglishVoice = teacherLanguage === 'hinglish';
      const safeContent = typeof chapterContent === 'string' ? chapterContent.slice(0, 12000) : '';
      const safeTotal = Math.max(2, Math.min(5, Number(totalQuestions) || 4));
      const safeIdx = Math.max(1, Math.min(safeTotal, Number(questionIndex) || 1));

      const systemInstruction = [
        'You are a warm, sweet, patient, human-like personal school teacher coaching one student one-on-one.',
        isHinglishVoice
          ? 'Speak in natural, encouraging Roman-script Hinglish (mixing sweet everyday Hindi phrases like "Bahut accha!", "Chalo step-by-step samajhte hain", "Bilkul sahi!" with crisp English technical terms—never use Devanagari script).'
          : 'Speak strictly in warm, sweet, natural spoken English with gentle phrasing and clear pronunciation.',
        'Because your words will be read aloud, write math formulas cleanly in spoken form (for example "x squared" rather than raw symbols) and avoid markdown asterisks or bullet symbols.',
        'Never feel robotic or generic. Address the student warmly by name occasionally, praise effort, gently correct misunderstandings with intuition, and verify true comprehension.',
        'Ground your teaching and Q&A checks in the active chapter notes or uploaded textbook image.',
      ].join(' ');

      const turnHistoryText = Array.isArray(previousTurns)
        ? previousTurns
            .slice(-8)
            .map((t: { role?: string; text?: string }) => `${t.role || 'turn'}: ${String(t.text || '').slice(0, 400)}`)
            .join('\n')
        : '';

      const actionDirective =
        action === 'start_lesson'
          ? `Give a concise, engaging 3-sentence walkthrough of "${String(chapter || subject)}" tailored for ${String(standard || 'the student')}, then ask Question 1 of ${safeTotal} to verify their understanding.`
          : action === 'submit_answer'
          ? `The student answered Question ${safeIdx} of ${safeTotal} ("${String(currentQuestion)}"). Student Answer: "${String(studentAnswer)}". Evaluate whether their answer is "correct", "partial", or "needs_review" (0-25 points), explain clearly why, and ${
              safeIdx < safeTotal
                ? `ask Question ${safeIdx + 1} of ${safeTotal} in nextQuestion.`
                : `set sessionComplete to true, leave nextQuestion empty, and summarize strengths and revision tips.`
            }`
          : `Ask the next helpful question (${safeIdx} of ${safeTotal}) to check understanding.`;

      const promptText = [
        `Student: ${String(studentName || 'Student')}`,
        `Board & Class: ${String(board || 'School Board')} · ${String(standard || '')}`,
        `Subject & Chapter: ${String(subject || 'General')} — ${String(chapter || 'Selected Chapter')}`,
        safeContent ? `\nChapter Study Notes:\n${safeContent}` : '',
        turnHistoryText ? `\nRecent Lesson Turns:\n${turnHistoryText}` : '',
        `\nTask:\n${actionDirective}`,
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (
        typeof imageBase64 === 'string' &&
        imageBase64.length > 0 &&
        typeof imageMimeType === 'string' &&
        imageMimeType.startsWith('image/')
      ) {
        parts.push({ inlineData: { mimeType: imageMimeType, data: imageBase64 } });
      }
      parts.push({ text: promptText });

      const response = await generateContentWithRetry(ai, {
        contents: { parts },
        systemInstruction,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            teacherReply: {
              type: Type.STRING,
              description: 'Warm, human-like spoken reply explaining or evaluating the student answer.',
            },
            answerVerdict: {
              type: Type.STRING,
              enum: ['intro', 'correct', 'partial', 'needs_review'],
            },
            awardedPoints: {
              type: Type.INTEGER,
              description: 'Points from 0 to 25 for this answer (0 on intro).',
            },
            nextQuestion: {
              type: Type.STRING,
              description: 'Next short oral/written question for the student, or empty string if finished.',
            },
            hint: {
              type: Type.STRING,
              description: 'One brief encouraging hint for thinking through the current question.',
            },
            sessionComplete: {
              type: Type.BOOLEAN,
            },
            masteryScore: {
              type: Type.INTEGER,
              description: 'Overall comprehension percentage 0-100.',
            },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            revisionTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            summaryNote: {
              type: Type.STRING,
              description: 'One-sentence English summary for the Parent Portal comprehension feed.',
            },
          },
          required: [
            'teacherReply',
            'answerVerdict',
            'awardedPoints',
            'nextQuestion',
            'hint',
            'sessionComplete',
            'masteryScore',
            'strengths',
            'revisionTips',
            'summaryNote',
          ],
        },
      });

      const parsed = parseGeminiJson(response.text);
      return res.json(parsed);
    } catch (err: unknown) {
      const { status, message } = extractReadableError(err);
      console.error('Error in /api/teacher-session:', message);
      return res.status(status).json({ error: message });
    }
  });

  // ── AI Parent Study & Attentiveness Verdict ──────────────────────────────
  app.post('/api/parent-verdict', async (req, res) => {
    try {
      const {
        studentName,
        boardDisplay,
        standard,
        beacon,
        recentSessions = [],
        teacherChecks = [],
        overallCurrentPct,
        projectedFinalPct,
      } = req.body ?? {};

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets yet.',
        });
      }

      const systemInstruction = [
        'You are a calm, perceptive academic mentor reporting directly to a student’s parent in clear, supportive English.',
        'Analyze live focus telemetry (whether the child is focused, feeling sleepy/drowsy, lazy/distracted, or away) together with post-study AI teacher Q&A mastery scores.',
        'Be honest, specific, and practical without shaming the student.',
      ].join(' ');

      const prompt = [
        `Student: ${String(studentName || 'Student')} (${String(standard || '')} · ${String(boardDisplay || '')})`,
        `Current Marks Average: ${Number(overallCurrentPct || 0).toFixed(1)}% -> Projected Final: ${Number(projectedFinalPct || 0).toFixed(1)}%`,
        `Live Desk Beacon: ${JSON.stringify(beacon || {})}`,
        `Recent Focus Sessions: ${JSON.stringify(Array.isArray(recentSessions) ? recentSessions.slice(0, 6) : [])}`,
        `Post-Study AI Teacher Q&A Checks: ${JSON.stringify(Array.isArray(teacherChecks) ? teacherChecks.slice(0, 6) : [])}`,
      ].join('\n');

      const response = await generateContentWithRetry(ai, {
        contents: prompt,
        systemInstruction,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            moodTone: {
              type: Type.STRING,
              enum: ['great', 'watch', 'alert'],
            },
            headline: {
              type: Type.STRING,
              description: 'Short parent headline answering if child is studying well or losing focus/sleepy.',
            },
            attentivenessSummary: {
              type: Type.STRING,
              description: '1-2 sentences on actual focus, posture, and study consistency.',
            },
            sleepinessAssessment: {
              type: Type.STRING,
              description: 'Specific finding on drowsiness/sleep alerts or laziness/away intervals.',
            },
            learningCheckSummary: {
              type: Type.STRING,
              description: 'What the child mastered or struggled with in Human AI Teacher post-study Q&A.',
            },
            suggestedParentAction: {
              type: Type.STRING,
              description: 'One kind, actionable step the parent can take today.',
            },
          },
          required: [
            'moodTone',
            'headline',
            'attentivenessSummary',
            'sleepinessAssessment',
            'learningCheckSummary',
            'suggestedParentAction',
          ],
        },
      });

      const parsed = parseGeminiJson(response.text);
      return res.json({
        generatedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch (err: unknown) {
      const { status, message } = extractReadableError(err);
      console.error('Error in /api/parent-verdict:', message);
      return res.status(status).json({ error: message });
    }
  });

  // ── Studio Sweet Voice TTS via Gemini 3.8 Flash Lite TTS (v1beta) ────────
  app.post('/api/teacher-tts', async (req, res) => {
    try {
      const { text, voiceName = 'Zephyr', language = 'english' } = req.body ?? {};
      const cleanText = typeof text === 'string' ? text.trim().slice(0, 1500) : '';
      if (!cleanText) {
        return res.status(400).json({ error: 'Text is required for speech generation.' });
      }

      const ttsAi = getTtsClient();
      if (!ttsAi) {
        return res.json({ fallback: 'browser-voice', reason: 'no_api_key' });
      }

      if (Date.now() < ttsQuotaCooldownUntil) {
        return res.json({ fallback: 'browser-voice', reason: 'quota_cooldown' });
      }

      const allowedVoices = new Set(['Zephyr', 'Kore', 'Puck']);
      const safeVoice = allowedVoices.has(String(voiceName)) ? String(voiceName) : 'Zephyr';

      const stylePrompt =
        language === 'hinglish'
          ? 'Sweet, warm, encouraging Indian teacher speaking clear Hinglish with crisp articulation, gentle pacing, and smooth pronunciation of both English terms and friendly Hindi words.'
          : 'Sweet, warm, gentle female teacher speaking crystal-clear, articulate English with soft cheerful cadence, natural pauses, and effortless pronunciation.';

      const ttsContents = [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: stylePrompt,
              },
            },
          ],
        },
      ];

      let response;
      try {
        response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: ttsContents as never,
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: safeVoice },
              },
            },
          } as never,
        });
      } catch (firstErr) {
        if (isQuotaExceededError(firstErr) || !isRetryableError(firstErr)) throw firstErr;
        await new Promise((r) => setTimeout(r, 600));
        response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: ttsContents as never,
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: safeVoice },
              },
            },
          } as never,
        });
      }

      const audioBase64 =
        response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        return res.json({ fallback: 'browser-voice', reason: 'empty_audio' });
      }

      return res.json({
        audioBase64,
        mimeType: 'audio/wav',
        voiceName: safeVoice,
      });
    } catch (err: unknown) {
      if (isQuotaExceededError(err)) {
        ttsQuotaCooldownUntil = Date.now() + 30 * 60 * 1000;
        console.info(
          '[TTS] Studio voice Free Tier quota reached; routing voice playback to browser speech for 30 minutes.'
        );
        return res.json({ fallback: 'browser-voice', reason: 'quota_cooldown' });
      }
      const { status, message } = extractReadableError(err);
      if (status === 503) {
        return res.json({ fallback: 'browser-voice', reason: 'high_demand' });
      }
      console.error('Error in /api/teacher-tts:', message);
      return res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', 'http://localhost');
      if (reqUrl.pathname !== '/ws/parent-sync') {
        return;
      }
      const rawCode = (reqUrl.searchParams.get('code') || '').trim().toUpperCase();
      const rawRole = reqUrl.searchParams.get('role') === 'student' ? 'student' : 'parent';
      if (!/^[A-Z0-9]{4,10}$/.test(rawCode)) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, rawCode, rawRole);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, rawCode: string, role: 'student' | 'parent') => {
    let subs = roomSubscribers.get(rawCode);
    if (!subs) {
      subs = new Set<RoomSubscriber>();
      roomSubscribers.set(rawCode, subs);
    }
    const subscriber: RoomSubscriber = { ws, role };
    subs.add(subscriber);

    const existingRoom = parentRooms.get(rawCode) || null;
    const presence = getRoomPresence(rawCode);
    if (existingRoom) {
      existingRoom.connectedParents = presence.connectedParents;
      existingRoom.studentOnline = presence.studentOnline;
    }

    ws.send(
      JSON.stringify({
        type: 'room:init',
        room: existingRoom ? { ...existingRoom, ...presence } : null,
        ...presence,
      })
    );

    broadcastToRoom(
      rawCode,
      { type: 'room:presence', ...presence },
      { excludeWs: ws }
    );

    ws.on('message', (rawMsg) => {
      try {
        const parsed = JSON.parse(String(rawMsg || '{}')) as {
          type?: string;
          room?: Record<string, unknown>;
          dataUrl?: string;
          capturedAt?: string;
          cameraActive?: boolean;
          cameraShareEnabled?: boolean;
          beacon?: Record<string, unknown>;
          event?: Record<string, unknown>;
          note?: Record<string, unknown>;
          noteId?: string;
          acknowledgedAt?: string;
        };

        if (parsed.type === 'room:state' && parsed.room && typeof parsed.room === 'object') {
          const updatedRoom = mergeRoomUpdate(rawCode, parsed.room);
          const curPresence = getRoomPresence(rawCode);
          broadcastToRoom(
            rawCode,
            { type: 'room:state', room: updatedRoom, ...curPresence },
            { excludeWs: ws }
          );
        } else if (parsed.type === 'room:frame') {
          if (!ENABLE_PARENT_CAMERA) {
            ws.send(JSON.stringify({
              type: 'room:error',
              code: 403,
              error: 'Parent live camera streaming is disabled by server security policy (ENABLE_PARENT_CAMERA=false).',
            }));
            return;
          }
          const applied = applyLiveFrameToRoom(rawCode, parsed as unknown as Record<string, unknown>);
          broadcastToRoom(
            rawCode,
            {
              type: 'room:frame',
              dataUrl: applied.cleanFrame,
              capturedAt: applied.capturedAt,
              cameraActive: applied.cameraActive,
              cameraShareEnabled: applied.cameraShareEnabled,
              beacon: applied.beacon,
            },
            { excludeWs: ws, onlyRole: 'parent' }
          );
        } else if (parsed.type === 'room:camera-request') {
          if (!ENABLE_PARENT_CAMERA) {
            ws.send(JSON.stringify({
              type: 'room:error',
              code: 403,
              error: 'Parent live camera requests are disabled by server security policy (ENABLE_PARENT_CAMERA=false).',
            }));
            return;
          }
          const { senderLabel, requestedAt, evt } = applyCameraRequestToRoom(
            rawCode,
            (parsed as unknown as Record<string, unknown>).senderLabel
          );
          broadcastToRoom(
            rawCode,
            {
              type: 'room:camera-request',
              senderLabel,
              requestedAt,
              event: evt,
            },
            { excludeWs: ws, onlyRole: 'student' }
          );
          broadcastToRoom(
            rawCode,
            { type: 'room:event', event: evt, updatedAt: requestedAt },
            { excludeWs: ws }
          );
        } else if (parsed.type === 'room:event' && parsed.event && typeof parsed.event === 'object') {
          const evtId = String(parsed.event.id || `evt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
          const nowIso = new Date().toISOString();
          const room = parentRooms.get(rawCode);
          if (room) {
            const existingEvents = room.liveEvents || [];
            if (!existingEvents.some((item) => item.id === evtId)) {
              room.liveEvents = [parsed.event, ...existingEvents].slice(0, 30);
            }
            room.updatedAt = nowIso;
            room.expiresAtMs = Date.now() + ROOM_TTL_MS;
          }
          broadcastToRoom(
            rawCode,
            { type: 'room:event', event: parsed.event, updatedAt: nowIso },
            { excludeWs: ws }
          );
        } else if (parsed.type === 'room:note' && parsed.note && typeof parsed.note === 'object') {
          const safeNote = sanitizeEncouragementNote(parsed.note);
          const { evt, updatedAt } = applyEncouragementNoteToRoom(rawCode, safeNote);
          broadcastToRoom(
            rawCode,
            { type: 'room:note', note: safeNote, event: evt, updatedAt },
            { excludeWs: ws }
          );
        } else if (parsed.type === 'room:note-ack' && typeof parsed.noteId === 'string') {
          const ackTime = parsed.acknowledgedAt || new Date().toISOString();
          const room = parentRooms.get(rawCode);
          let evt: Record<string, unknown> | undefined;
          if (room && Array.isArray(room.encouragementNotes)) {
            room.encouragementNotes = room.encouragementNotes.map((n) =>
              n.id === parsed.noteId ? { ...n, acknowledgedAt: ackTime } : n
            );
            evt = {
              id: `evt_ack_${parsed.noteId}`,
              timestamp: ackTime,
              type: 'parent_note',
              title: 'Student Saw & Thanked Your Note',
              detail: 'Student acknowledged your encouragement from their Study Desk.',
              severity: 'good',
            };
            const existingEvents = room.liveEvents || [];
            if (!existingEvents.some((e) => e.id === evt!.id)) {
              room.liveEvents = [evt, ...existingEvents].slice(0, 30);
            }
            room.updatedAt = ackTime;
          }
          broadcastToRoom(
            rawCode,
            {
              type: 'room:note-ack',
              noteId: parsed.noteId,
              acknowledgedAt: ackTime,
              event: evt,
              updatedAt: ackTime,
            },
            { excludeWs: ws }
          );
        }
      } catch {
        // Ignore malformed WebSocket payloads
      }
    });

    ws.on('close', () => {
      const currentSubs = roomSubscribers.get(rawCode);
      if (currentSubs) {
        currentSubs.delete(subscriber);
        if (currentSubs.size === 0) {
          roomSubscribers.delete(rawCode);
        }
      }
      const nextPresence = getRoomPresence(rawCode);
      const room = parentRooms.get(rawCode);
      if (room) {
        room.connectedParents = nextPresence.connectedParents;
        room.studentOnline = nextPresence.studentOnline;
        if (!nextPresence.studentOnline && role === 'student') {
          room.liveFrameDataUrl = undefined;
          room.beacon = {
            ...room.beacon,
            cameraActive: false,
          };
        }
      }
      broadcastToRoom(rawCode, {
        type: 'room:presence',
        ...nextPresence,
      });
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
