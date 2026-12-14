import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  StudentProfile,
  TeacherCheckResult,
  getDisplayBoardName,
} from '../lib/boards';
import {
  BUILTIN_CHAPTERS,
  ChapterDoc,
  filterChaptersForProfile,
  loadCustomChapters,
  loadCustomChaptersAsync,
} from '../lib/textbookLibrary';
import {
  VOICE_PERSONA_OPTIONS,
  VoicePersona,
  speakWithSweetVoice,
  stopAllSweetSpeech,
} from '../lib/sweetVoice';

interface HumanTeacherPanelProps {
  profile: StudentProfile;
  initialSubject?: string;
  initialChapterId?: string;
  onSaveTeacherCheck: (result: TeacherCheckResult) => void;
}

interface TeacherChatTurn {
  id: string;
  role: 'teacher' | 'student';
  text: string;
  verdict?: 'intro' | 'correct' | 'partial' | 'needs_review';
  questionText?: string;
  hint?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const HumanTeacherPanel: React.FC<HumanTeacherPanelProps> = ({
  profile,
  initialSubject,
  initialChapterId,
  onSaveTeacherCheck,
}) => {
  const [customChapters, setCustomChapters] = useState<ChapterDoc[]>(() => loadCustomChapters());

  useEffect(() => {
    let cancelled = false;
    loadCustomChaptersAsync().then((loaded) => {
      if (!cancelled) setCustomChapters(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const allChapters = useMemo(
    () => filterChaptersForProfile([...customChapters, ...BUILTIN_CHAPTERS], profile, false),
    [customChapters, profile]
  );

  const [selectedChapterId, setSelectedChapterId] = useState<string>(() => {
    if (initialChapterId && allChapters.some((c) => c.id === initialChapterId)) {
      return initialChapterId;
    }
    if (initialSubject) {
      const match = allChapters.find((c) =>
        c.subject.toLowerCase().includes(initialSubject.toLowerCase())
      );
      if (match) return match.id;
    }
    return allChapters[0]?.id || BUILTIN_CHAPTERS[0].id;
  });

  useEffect(() => {
    if (initialChapterId && allChapters.some((c) => c.id === initialChapterId)) {
      setSelectedChapterId(initialChapterId);
    } else if (initialSubject) {
      const match = allChapters.find((c) =>
        c.subject.toLowerCase().includes(initialSubject.toLowerCase())
      );
      if (match) setSelectedChapterId(match.id);
    }
  }, [initialSubject, initialChapterId, allChapters]);

  const activeChapter: ChapterDoc =
    allChapters.find((c) => c.id === selectedChapterId) ||
    allChapters[0] ||
    BUILTIN_CHAPTERS[0];

  const boardDisplay = getDisplayBoardName(
    profile.board,
    profile.state,
    profile.customBoard,
    profile.country
  );

  // Voice & Language Mode (UI stays clean English; teacher voice has optional Hinglish mode)
  const [voiceMode, setVoiceMode] = useState<'english' | 'hinglish'>('english');
  const [voicePersona, setVoicePersona] = useState<VoicePersona>('Zephyr');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);

  // Lesson & Q&A Check Loop State
  const TOTAL_QUESTIONS = 4;
  const [sessionActive, setSessionActive] = useState<boolean>(false);
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [sessionComplete, setSessionComplete] = useState<boolean>(false);
  const [questionIndex, setQuestionIndex] = useState<number>(1);
  const [currentQuestion, setCurrentQuestion] = useState<string>('');
  const [studentInput, setStudentInput] = useState<string>('');
  const [turns, setTurns] = useState<TeacherChatTurn[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [latestMastery, setLatestMastery] = useState<TeacherCheckResult | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      stopAllSweetSpeech();
    };
  }, []);

  const speakTeacherText = (text: string, question?: string, forceSpeak = false) => {
    if (!forceSpeak && !autoSpeak) return;
    const spoken = question ? `${text} ${question}` : text;
    void speakWithSweetVoice(spoken, {
      voicePersona,
      langMode: voiceMode,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const stopSpeaking = () => {
    stopAllSweetSpeech();
    setIsSpeaking(false);
  };

  const safeReadJson = async (res: Response) => {
    const rawText = await res.text();
    try {
      return rawText ? JSON.parse(rawText) : {};
    } catch {
      return {
        error: `AI Teacher server returned HTTP ${res.status}. Please retry in a moment.`,
      };
    }
  };

  const startLessonAndQa = async () => {
    setApiError(null);
    setOfflineMode(false);
    setSessionComplete(false);
    setLatestMastery(null);
    setQuestionIndex(1);
    setTurns([]);
    setLoading(true);
    setSessionActive(true);

    try {
      const res = await fetch('/api/teacher-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start_lesson',
          studentName: profile.studentName,
          board: boardDisplay,
          standard: profile.standard,
          subject: activeChapter.subject,
          chapter: activeChapter.chapter,
          chapterContent: activeChapter.content,
          imageBase64: activeChapter.imageBase64,
          imageMimeType: activeChapter.imageMimeType,
          teacherLanguage: voiceMode,
          questionIndex: 1,
          totalQuestions: TOTAL_QUESTIONS,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok) {
        setApiError(
          data.error || `AI Teacher request failed (HTTP ${res.status}). Please retry.`
        );
        setSessionActive(false);
        return;
      }

      const introTurn: TeacherChatTurn = {
        id: `t_${Date.now()}`,
        role: 'teacher',
        text: data.teacherReply,
        verdict: 'intro',
        questionText: data.nextQuestion,
        hint: data.hint,
      };
      setTurns([introTurn]);
      setCurrentQuestion(data.nextQuestion || '');
      speakTeacherText(data.teacherReply, data.nextQuestion);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Connection error (${err.message}). Check your internet or retry.`
          : 'Unable to connect to the AI Teacher service. Please retry.';
      setApiError(msg);
      setSessionActive(false);
    } finally {
      setLoading(false);
    }
  };

  const startOfflineChapterQuiz = () => {
    setApiError(null);
    setOfflineMode(true);
    const sentences = activeChapter.content
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 25);
    const keyPoint = sentences[0] || activeChapter.summary;
    const secondPoint = sentences[1] || `Core concepts in ${activeChapter.chapter}`;
    const q1 = `In your own words, explain the main idea of "${activeChapter.chapter}" (${activeChapter.subject}).`;
    setSessionComplete(false);
    setLatestMastery(null);
    setQuestionIndex(1);
    setSessionActive(true);
    setCurrentQuestion(q1);
    const recapText = `Offline Textbook Mode. Key recap from ${activeChapter.chapter}: ${keyPoint} ${secondPoint}`;
    setTurns([
      {
        id: `t_off_${Date.now()}`,
        role: 'teacher',
        text: recapText,
        verdict: 'intro',
        questionText: q1,
        hint: 'Focus on the definition, formula, or core rule you just read.',
      },
    ]);
    speakTeacherText(recapText, q1);
  };

  const handleSubmitAnswer = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanAns = studentInput.trim();
    if (!cleanAns || loading || sessionComplete) return;

    setApiError(null);
    const studentTurn: TeacherChatTurn = {
      id: `s_${Date.now()}`,
      role: 'student',
      text: cleanAns,
    };
    const nextTurns = [...turns, studentTurn];
    setTurns(nextTurns);
    setStudentInput('');

    if (offlineMode) {
      const keywords = activeChapter.content
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length >= 5);
      const uniqueKeywords = Array.from(new Set(keywords)).slice(0, 25);
      const ansLower = cleanAns.toLowerCase();
      const matched = uniqueKeywords.filter((k) => ansLower.includes(k));
      const verdict: TeacherChatTurn['verdict'] =
        matched.length >= 2 || cleanAns.split(/\s+/).length >= 8 ? 'correct' : 'partial';

      const offlineQuestions = [
        `In your own words, explain the main idea of "${activeChapter.chapter}".`,
        `Write one key formula, rule, or example you remember from "${activeChapter.chapter}".`,
        `What is one common mistake to avoid in "${activeChapter.chapter}"?`,
      ];
      const nextQ = questionIndex < 3 ? offlineQuestions[questionIndex] : '';
      const reply =
        verdict === 'correct'
          ? `Good effort! Your response included key chapter ideas (${matched.slice(0, 3).join(', ') || 'clear explanation'}).`
          : `Nice try—try adding a specific definition or example from ${activeChapter.chapter} when revising.`;

      const teacherTurn: TeacherChatTurn = {
        id: `t_off_${Date.now()}`,
        role: 'teacher',
        text: reply,
        verdict,
        questionText: nextQ,
        hint: nextQ ? 'Check the chapter summary if you need a clue.' : undefined,
      };
      setTurns([...nextTurns, teacherTurn]);

      if (questionIndex >= 3) {
        setSessionComplete(true);
        setCurrentQuestion('');
        const checkResult: TeacherCheckResult = {
          id: `tc_${Date.now()}`,
          timestamp: new Date().toISOString(),
          subject: activeChapter.subject,
          chapter: activeChapter.chapter,
          voiceMode,
          questionsAnswered: 3,
          masteryScore: verdict === 'correct' ? 80 : 65,
          strengths: [`Completed offline recall for ${activeChapter.chapter}`],
          revisionTips: ['Re-run AI Teacher Q&A once AI demand clears for deeper grading'],
          summaryNote: `Completed 3 offline textbook recall checks for ${activeChapter.chapter}.`,
        };
        setLatestMastery(checkResult);
        onSaveTeacherCheck(checkResult);
        speakTeacherText(reply);
      } else {
        setQuestionIndex((q) => q + 1);
        setCurrentQuestion(nextQ);
        speakTeacherText(reply, nextQ);
      }
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/teacher-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_answer',
          studentName: profile.studentName,
          board: boardDisplay,
          standard: profile.standard,
          subject: activeChapter.subject,
          chapter: activeChapter.chapter,
          chapterContent: activeChapter.content,
          imageBase64: activeChapter.imageBase64,
          imageMimeType: activeChapter.imageMimeType,
          teacherLanguage: voiceMode,
          questionIndex,
          totalQuestions: TOTAL_QUESTIONS,
          currentQuestion,
          studentAnswer: cleanAns,
          previousTurns: nextTurns.map((t) => ({ role: t.role, text: t.text })),
        }),
      });

      const data = await safeReadJson(res);
      if (!res.ok) {
        setTurns(turns);
        setStudentInput(cleanAns);
        setApiError(data.error || `Could not evaluate your answer (HTTP ${res.status}).`);
        return;
      }

      const teacherTurn: TeacherChatTurn = {
        id: `t_${Date.now()}`,
        role: 'teacher',
        text: data.teacherReply,
        verdict: data.answerVerdict,
        questionText: data.sessionComplete ? '' : data.nextQuestion,
        hint: data.hint,
      };
      setTurns((prev) => [...prev, teacherTurn]);

      if (data.sessionComplete || questionIndex >= TOTAL_QUESTIONS) {
        setSessionComplete(true);
        setCurrentQuestion('');
        const checkResult: TeacherCheckResult = {
          id: `tc_${Date.now()}`,
          timestamp: new Date().toISOString(),
          subject: activeChapter.subject,
          chapter: activeChapter.chapter,
          voiceMode,
          questionsAnswered: questionIndex,
          masteryScore: Math.max(10, Math.min(100, Number(data.masteryScore) || 75)),
          strengths: Array.isArray(data.strengths) ? data.strengths : [],
          revisionTips: Array.isArray(data.revisionTips) ? data.revisionTips : [],
          summaryNote:
            data.summaryNote ||
            `Completed ${questionIndex} Q&A checks on ${activeChapter.chapter}.`,
        };
        setLatestMastery(checkResult);
        onSaveTeacherCheck(checkResult);
        speakTeacherText(data.teacherReply);
      } else {
        setQuestionIndex((q) => q + 1);
        setCurrentQuestion(data.nextQuestion || '');
        speakTeacherText(data.teacherReply, data.nextQuestion);
      }
    } catch (err) {
      setTurns(turns);
      setStudentInput(cleanAns);
      setApiError(
        err instanceof Error && err.message
          ? `Connection issue (${err.message}). Your answer is preserved—tap Send Answer to retry.`
          : 'Unable to reach AI Teacher service right now. Your answer is preserved—tap Send Answer to retry.'
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceAnswer = () => {
    setMicError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicError(
        'Voice microphone is not supported in this browser. Please type your answer below.'
      );
      return;
    }

    try {
      stopSpeaking();
      const rec = new SpeechRec();
      rec.lang = voiceMode === 'hinglish' ? 'en-IN' : 'en-US';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i++) {
          spoken += event.results[i][0].transcript + ' ';
        }
        setStudentInput(spoken.trim());
      };

      rec.onerror = (ev) => {
        setMicError(`Microphone issue (${ev.error}). You can type your answer instead.`);
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setMicError('Could not start microphone.');
      setListening(false);
    }
  };

  const pastChecks = profile.teacherChecks || [];

  return (
    <div className="space-y-6">
      {/* Human AI Teacher Header & Chapter Picker */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-blue-700" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                Human-Like AI Teacher &amp; Post-Study Q&amp;A
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Walks you through a chapter step-by-step, asks oral or typed questions to verify real understanding, and shares your mastery score with the Parent Portal.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Voice Language Switch (UI stays English; optional Hinglish teacher voice) */}
            <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setVoiceMode('english')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  voiceMode === 'english'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                English Voice
              </button>
              <button
                type="button"
                onClick={() => setVoiceMode('hinglish')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  voiceMode === 'hinglish'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Hinglish Voice
              </button>
            </div>

            <select
              aria-label="Teacher voice style"
              value={voicePersona}
              onChange={(e) => setVoicePersona(e.target.value as VoicePersona)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800"
            >
              {VOICE_PERSONA_OPTIONS.map((vp) => (
                <option key={vp.id} value={vp.id}>
                  {vp.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center gap-1.5"
            >
              {autoSpeak ? (
                <Volume2 className="w-3.5 h-3.5 text-blue-700" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{autoSpeak ? 'Teacher Voice ON' : 'Voice Muted'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-8">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Select Chapter to Study &amp; Verify ({profile.standard})
            </label>
            <select
              value={activeChapter.id}
              onChange={(e) => setSelectedChapterId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white"
            >
              {allChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.subject} — {c.chapter}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <button
              type="button"
              onClick={startLessonAndQa}
              disabled={loading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {loading && !sessionActive
                  ? 'Preparing Lesson...'
                  : sessionActive
                  ? 'Restart Chapter Q&A'
                  : 'Start Lesson & Post-Study Q&A'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {apiError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 flex-1 min-w-[200px]">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{apiError}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={turns.length === 0 ? startLessonAndQa : () => handleSubmitAnswer()}
              disabled={loading}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-900 font-medium hover:bg-rose-100 whitespace-nowrap"
            >
              Retry AI Teacher
            </button>
            {turns.length === 0 && (
              <button
                type="button"
                onClick={startOfflineChapterQuiz}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-700 text-white font-medium hover:bg-rose-800 whitespace-nowrap"
              >
                Offline Chapter Prompt
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive Voice + Chat Conversation Area */}
      {sessionActive && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-blue-700" />
              <span className="text-sm font-semibold text-slate-900">
                {activeChapter.subject}: {activeChapter.chapter}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="text-xs font-medium text-blue-700 hover:underline flex items-center gap-1"
                >
                  <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                  <span>Speaking (Tap to Mute)</span>
                </button>
              )}
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {sessionComplete
                  ? 'Q&A Verified'
                  : `Check ${questionIndex} of ${TOTAL_QUESTIONS}`}
              </span>
            </div>
          </div>

          {/* Conversation Transcript */}
          <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.role === 'student' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-4 text-sm space-y-2 ${
                    turn.role === 'student'
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-900'
                  }`}
                >
                  {turn.role === 'teacher' && (
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                      <span>AI Human Teacher</span>
                      <div className="flex items-center gap-2.5">
                        {turn.verdict && turn.verdict !== 'intro' && (
                          <span
                            className={
                              turn.verdict === 'correct'
                                ? 'text-teal-700'
                                : turn.verdict === 'partial'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }
                          >
                            {turn.verdict === 'correct'
                              ? 'Strong Answer'
                              : turn.verdict === 'partial'
                              ? 'Partially Right'
                              : 'Needs Review'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => speakTeacherText(turn.text, turn.questionText, true)}
                          className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium"
                          title="Listen with sweet English pronunciation"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Listen</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <p className="leading-relaxed whitespace-pre-line">{turn.text}</p>

                  {turn.questionText && (
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs sm:text-sm font-medium space-y-1">
                      <div>Question: {turn.questionText}</div>
                      {turn.hint && (
                        <div className="text-[11px] font-normal text-blue-800">
                          Hint: {turn.hint}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  Your teacher is reviewing your response...
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Mastery Summary Card on Completion */}
          {sessionComplete && latestMastery && (
            <div className="p-4 sm:p-5 rounded-2xl bg-teal-50 border border-teal-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-teal-950 font-bold text-base">
                  <Award className="w-5 h-5 text-teal-700" />
                  <span>Post-Study Verification Complete</span>
                </div>
                <div className="text-sm font-mono font-bold text-teal-900 tabular-nums">
                  Mastery Score: {latestMastery.masteryScore}%
                </div>
              </div>
              <p className="text-xs text-teal-900">{latestMastery.summaryNote}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {latestMastery.strengths.length > 0 && (
                  <div className="p-3 rounded-xl bg-white/80 border border-teal-200">
                    <div className="font-semibold text-teal-900 mb-1">Key Strengths</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                      {latestMastery.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {latestMastery.revisionTips.length > 0 && (
                  <div className="p-3 rounded-xl bg-white/80 border border-amber-200">
                    <div className="font-semibold text-amber-900 mb-1">Quick Revision Tips</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                      {latestMastery.revisionTips.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="text-[11px] text-teal-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Synced to Parent Portal comprehension feed automatically.</span>
              </div>
            </div>
          )}

          {/* Voice + Text Answer Composer */}
          {!sessionComplete && (
            <form onSubmit={handleSubmitAnswer} className="space-y-2 pt-2 border-t border-slate-100">
              {micError && (
                <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  {micError}
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={toggleVoiceAnswer}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
                    listening
                      ? 'bg-rose-600 text-white'
                      : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4 text-blue-700" />
                  )}
                  <span>{listening ? 'Stop Mic' : 'Speak Answer'}</span>
                </button>

                <input
                  type="text"
                  value={studentInput}
                  onChange={(e) => setStudentInput(e.target.value)}
                  placeholder={
                    voiceMode === 'hinglish'
                      ? 'Speak or type your answer in English or Hinglish...'
                      : 'Speak or type your answer to the teacher...'
                  }
                  className="flex-1 min-h-[44px] px-4 py-2 text-sm border border-slate-300 rounded-xl"
                />

                <button
                  type="submit"
                  disabled={loading || !studentInput.trim()}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-45 text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>Send Answer</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Past Post-Study Q&A Check History */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
        <h4 className="text-base font-semibold text-slate-900">
          Verified Chapter Mastery Checks ({pastChecks.length})
        </h4>
        {pastChecks.length === 0 ? (
          <p className="text-xs text-slate-500">
            Complete your first interactive Q&amp;A lesson above to verify understanding and update your Parent Portal mastery log.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pastChecks.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {c.subject} · {c.chapter}
                  </span>
                  <span className="font-mono text-xs font-bold text-teal-700 tabular-nums shrink-0">
                    {c.masteryScore}%
                  </span>
                </div>
                <p className="text-xs text-slate-600">{c.summaryNote}</p>
                <div className="text-[11px] text-slate-400">
                  {new Date(c.timestamp).toLocaleDateString()} · {c.voiceMode === 'hinglish' ? 'Hinglish Voice' : 'English Voice'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
