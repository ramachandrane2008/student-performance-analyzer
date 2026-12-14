import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  GraduationCap,
  Lightbulb,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  StudentProfile,
  getDisplayBoardName,
  getStateBoardDetails,
  predictSchoolPerformance,
} from '../lib/boards';
import { speakWithSweetVoice, stopAllSweetSpeech } from '../lib/sweetVoice';
import {
  BUILTIN_CHAPTERS,
  ChapterDoc,
  DoubtAnswer,
  compressDataUrl,
  compressImageFile,
  deleteCustomChapterAsync,
  extractPdfContentClient,
  filterChaptersForProfile,
  getBookCoverageSummary,
  loadCustomChapters,
  loadCustomChaptersAsync,
  mapStandardToGradeBand,
  saveCustomChapterAsync,
  solveDoubtOffline,
} from '../lib/textbookLibrary';

interface DoubtSolverPanelProps {
  profile: StudentProfile;
  initialQuestionPrompt?: { text: string; ts: number } | null;
  onLaunchTeacherForChapter?: (subject: string, chapterId: string) => void;
}

interface PendingAttachment {
  name: string;
  chapterTitle: string;
  imageBase64?: string;
  imageMimeType?: string;
  extractedText?: string;
  pageCount?: number;
  isScannedPdf?: boolean;
}

interface DoubtChatTurn {
  id: string;
  role: 'student' | 'teacher';
  text: string;
  attachmentPreviewUrl?: string;
  attachmentLabel?: string;
  answer?: DoubtAnswer;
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

export const DoubtSolverPanel: React.FC<DoubtSolverPanelProps> = ({
  profile,
  initialQuestionPrompt,
  onLaunchTeacherForChapter,
}) => {
  const [customChapters, setCustomChapters] = useState<ChapterDoc[]>(() => loadCustomChapters());
  const studentBand = mapStandardToGradeBand(profile.standard);

  const prediction = useMemo(() => predictSchoolPerformance(profile), [profile]);
  const boardDisplay = getDisplayBoardName(
    profile.board,
    profile.state,
    profile.customBoard,
    profile.country
  );
  const stateDetails = getStateBoardDetails(profile.state);

  // Hydrate persistent IndexedDB chapters (compressed photos, PDFs, AI-generated notes)
  useEffect(() => {
    let cancelled = false;
    loadCustomChaptersAsync().then((loaded) => {
      if (!cancelled) setCustomChapters(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const mergedChapters = useMemo(
    () => [...customChapters, ...BUILTIN_CHAPTERS],
    [customChapters]
  );

  // Textbook Shelf Filtering
  const [showAllBoards, setShowAllBoards] = useState<boolean>(false);
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showReaderBody, setShowReaderBody] = useState<boolean>(false);

  // Missing Chapter AI Generator & Manual Note Form
  const [genTopic, setGenTopic] = useState<string>('');
  const [genSubject, setGenSubject] = useState<string>(
    profile.subjects[0]?.subject || 'Mathematics'
  );
  const [generatingNotes, setGeneratingNotes] = useState<boolean>(false);
  const [shelfStatus, setShelfStatus] = useState<string | null>(null);
  const [shelfError, setShelfError] = useState<string | null>(null);
  const [showManualAdd, setShowManualAdd] = useState<boolean>(false);
  const [manualTitle, setManualTitle] = useState<string>('');
  const [manualNotes, setManualNotes] = useState<string>('');

  const profileScopedChapters = useMemo(
    () => filterChaptersForProfile(mergedChapters, profile, showAllBoards),
    [mergedChapters, profile, showAllBoards]
  );

  const subjectOptions = useMemo(() => {
    const fromBooks = profileScopedChapters.map((c) => c.subject).filter(Boolean);
    const fromProfile = profile.subjects.map((s) => s.subject).filter(Boolean);
    return Array.from(new Set([...fromBooks, ...fromProfile]));
  }, [profile.subjects, profileScopedChapters]);

  const filteredShelfChapters = useMemo(() => {
    const cleanQ = searchQuery.trim().toLowerCase();
    return profileScopedChapters.filter((doc) => {
      const subjOk =
        subjectFilter === 'ALL' ||
        doc.subject.toLowerCase().includes(subjectFilter.toLowerCase()) ||
        subjectFilter.toLowerCase().includes(doc.subject.toLowerCase());
      if (!subjOk) return false;
      if (!cleanQ) return true;
      const hay = `${doc.subject} ${doc.chapter} ${doc.summary} ${doc.content}`.toLowerCase();
      return hay.includes(cleanQ);
    });
  }, [profileScopedChapters, subjectFilter, searchQuery]);

  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    () => profileScopedChapters[0]?.id || BUILTIN_CHAPTERS[0].id
  );

  const selectedChapter: ChapterDoc =
    profileScopedChapters.find((c) => c.id === selectedChapterId) ||
    filteredShelfChapters[0] ||
    profileScopedChapters[0] ||
    BUILTIN_CHAPTERS[0];

  const coverage = useMemo(
    () => getBookCoverageSummary(mergedChapters, profile),
    [mergedChapters, profile]
  );

  const weakSubjectsList = useMemo(() => {
    const priority = prediction.subjects
      .filter((s) => s.status !== 'On Track')
      .map((s) => `${s.subject} (${s.currentPct}%)`);
    if (priority.length > 0) return priority.join(', ');
    return prediction.subjects
      .slice(0, 2)
      .map((s) => `${s.subject} (${s.currentPct}%)`)
      .join(', ');
  }, [prediction.subjects]);

  const subjectsSummary = useMemo(
    () =>
      prediction.subjects
        .map((s) => `${s.subject}: ${s.currentPct}% (target ${s.targetPct}%)`)
        .join('; '),
    [prediction.subjects]
  );

  // Multi-Turn Doubt Chat State
  const [turns, setTurns] = useState<DoubtChatTurn[]>([]);
  const [question, setQuestion] = useState<string>('');

  useEffect(() => {
    if (!initialQuestionPrompt?.text) return;
    setQuestion(initialQuestionPrompt.text);
  }, [initialQuestionPrompt]);
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);
  const [saveAttachmentToShelf, setSaveAttachmentToShelf] = useState<boolean>(true);
  const [processingFile, setProcessingFile] = useState<boolean>(false);

  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [autoSpeakReplies, setAutoSpeakReplies] = useState<boolean>(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);

  // Voice Mic Input
  const [listening, setListening] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Camera Book Page Capture
  const [snapCamOpen, setSnapCamOpen] = useState<boolean>(false);
  const [snapFacing, setSnapFacing] = useState<'environment' | 'user'>('environment');
  const [snapCamError, setSnapCamError] = useState<string | null>(null);
  const snapVideoRef = useRef<HTMLVideoElement | null>(null);
  const snapStreamRef = useRef<MediaStream | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loadingAi]);

  const stopSnapCamera = () => {
    if (snapStreamRef.current) {
      snapStreamRef.current.getTracks().forEach((t) => t.stop());
      snapStreamRef.current = null;
    }
    if (snapVideoRef.current) {
      snapVideoRef.current.srcObject = null;
    }
    setSnapCamOpen(false);
  };

  useEffect(() => {
    return () => {
      stopSnapCamera();
      recognitionRef.current?.stop();
      stopAllSweetSpeech();
    };
  }, []);

  const safeReadJson = async (res: Response): Promise<Record<string, unknown>> => {
    const raw = await res.text();
    try {
      return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    } catch {
      return { error: `Server returned HTTP ${res.status}. Please retry.` };
    }
  };

  const speakTurnAnswer = (turnId: string, answer: DoubtAnswer, force = true) => {
    if (force && speakingTurnId === turnId) {
      stopAllSweetSpeech();
      setSpeakingTurnId(null);
      return;
    }
    const text = `${answer.diagnosis}. ${answer.explanation}. ${answer.howToStudy}. ${answer.memorySteps.join('. ')}`;
    void speakWithSweetVoice(text, {
      voicePersona: 'Zephyr',
      langMode: 'english',
      onStart: () => setSpeakingTurnId(turnId),
      onEnd: () => setSpeakingTurnId((cur) => (cur === turnId ? null : cur)),
    });
  };

  const openSnapCamera = async (facing: 'environment' | 'user' = snapFacing) => {
    setSnapCamError(null);
    stopSnapCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setSnapCamError('Camera capture is unavailable here. Use "Attach Photo / PDF" instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      snapStreamRef.current = stream;
      setSnapCamOpen(true);
      window.setTimeout(() => {
        if (snapVideoRef.current) {
          snapVideoRef.current.srcObject = stream;
          snapVideoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Camera permission denied';
      setSnapCamError(`Could not open camera (${msg}). You can attach a photo or PDF file below.`);
    }
  };

  const captureBookPagePhoto = async () => {
    const video = snapVideoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    try {
      const compressed = await compressDataUrl(rawDataUrl, 1400, 0.82);
      const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const activeSubj =
        subjectFilter !== 'ALL' ? subjectFilter : selectedChapter.subject || 'General';
      setPendingAttachment({
        name: `${activeSubj} Book Photo (${timeLabel})`,
        chapterTitle: `${activeSubj} Page Photo (${timeLabel})`,
        imageBase64: compressed.base64,
        imageMimeType: compressed.mimeType,
      });
      setSaveAttachmentToShelf(true);
      setShelfError(null);
      stopSnapCamera();
    } catch (err) {
      setSnapCamError(err instanceof Error ? err.message : 'Unable to capture photo.');
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAiError(null);
    setShelfError(null);
    setProcessingFile(true);
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'Uploaded Textbook Page';

    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const pdfRes = await extractPdfContentClient(file);
        if (!pdfRes.text && !pdfRes.previewImageBase64) {
          setAiError(
            `Could not extract text or page preview from "${file.name}". Please try taking a photo of the page.`
          );
          return;
        }
        setPendingAttachment({
          name: file.name,
          chapterTitle: baseName,
          extractedText: pdfRes.text || undefined,
          imageBase64: pdfRes.previewImageBase64,
          imageMimeType: pdfRes.previewImageMimeType,
          pageCount: pdfRes.pageCount,
          isScannedPdf: pdfRes.isScanned,
        });
        setSaveAttachmentToShelf(true);
        return;
      }

      if (file.type.startsWith('image/')) {
        const compressed = await compressImageFile(file, 1400, 0.82);
        setPendingAttachment({
          name: file.name,
          chapterTitle: baseName,
          imageBase64: compressed.base64,
          imageMimeType: compressed.mimeType,
        });
        setSaveAttachmentToShelf(true);
        return;
      }

      const txt = (await file.text()).trim();
      if (!txt) {
        setAiError(`"${file.name}" appears empty.`);
        return;
      }
      setPendingAttachment({
        name: file.name,
        chapterTitle: baseName,
        extractedText: txt.slice(0, 14000),
      });
      setSaveAttachmentToShelf(true);
    } catch (err) {
      setAiError(
        err instanceof Error && err.message
          ? `Could not read "${file.name}": ${err.message}`
          : `Could not read "${file.name}". Try a crisp image or selectable PDF.`
      );
    } finally {
      setProcessingFile(false);
    }
  };

  const handleGenerateMissingNotes = async (topicOverride?: string, subjOverride?: string) => {
    const cleanTopic = (topicOverride ?? genTopic ?? searchQuery).trim();
    const cleanSubj = (
      subjOverride ??
      (subjectFilter !== 'ALL' ? subjectFilter : genSubject)
    ).trim();

    if (!cleanTopic) {
      setShelfError('Enter a chapter or topic name to generate textbook notes.');
      return;
    }

    setShelfError(null);
    setShelfStatus(null);
    setGeneratingNotes(true);

    try {
      const res = await fetch('/api/generate-chapter-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: cleanSubj || 'General',
          chapterTopic: cleanTopic,
          standard: profile.standard,
          board: boardDisplay,
          state: profile.state,
          studentName: profile.studentName,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok) {
        setShelfError(
          typeof data.error === 'string'
            ? data.error
            : `Failed to generate chapter notes (HTTP ${res.status}).`
        );
        return;
      }

      const formulas = Array.isArray(data.keyFormulas)
        ? (data.keyFormulas as string[]).map((f, i) => `${i + 1}. ${f}`).join('\n')
        : '';
      const tips = Array.isArray(data.examTips)
        ? (data.examTips as string[]).map((t) => `- ${t}`).join('\n')
        : '';

      const fullContent = [
        String(data.content || ''),
        formulas ? `\nKey Formulas & Rules:\n${formulas}` : '',
        tips ? `\nExam Scoring Tips:\n${tips}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const newDoc: ChapterDoc = {
        id: `ai_${Date.now()}`,
        boardTag: profile.board,
        stateTag: profile.state,
        gradeBand: studentBand,
        subject: cleanSubj || 'General',
        chapter: String(data.chapterTitle || cleanTopic),
        summary: String(data.summary || `AI study notes for ${cleanTopic}`),
        content: fullContent,
        sourceType: 'ai-generated',
        createdAt: new Date().toISOString(),
      };

      const saved = await saveCustomChapterAsync(newDoc);
      setCustomChapters(saved.chapters);
      setSelectedChapterId(newDoc.id);
      setSubjectFilter('ALL');
      setSearchQuery('');
      setGenTopic('');
      setShowReaderBody(true);
      setShelfStatus(
        saved.storageWarning ||
          `Generated & saved "${newDoc.chapter}" to your ${studentBand} shelf.`
      );
    } catch (err) {
      setShelfError(
        err instanceof Error && err.message
          ? `Network error (${err.message}). Please retry.`
          : 'Unable to reach AI note generator right now.'
      );
    } finally {
      setGeneratingNotes(false);
    }
  };

  const handleSaveManualChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    setShelfError(null);
    setShelfStatus(null);
    if (!manualTitle.trim()) {
      setShelfError('Please enter a chapter title.');
      return;
    }
    if (manualNotes.trim().length < 15) {
      setShelfError('Please enter at least 15 characters of textbook notes.');
      return;
    }

    const subj = subjectFilter !== 'ALL' ? subjectFilter : genSubject || 'General';
    const doc: ChapterDoc = {
      id: `custom_${Date.now()}`,
      boardTag: profile.board,
      stateTag: profile.state,
      gradeBand: studentBand,
      subject: subj,
      chapter: manualTitle.trim(),
      summary: manualNotes.trim().slice(0, 120),
      content: manualNotes.trim(),
      sourceType: 'uploaded',
      createdAt: new Date().toISOString(),
    };
    const saved = await saveCustomChapterAsync(doc);
    setCustomChapters(saved.chapters);
    setSelectedChapterId(doc.id);
    setManualTitle('');
    setManualNotes('');
    setShowManualAdd(false);
    setShowReaderBody(true);
    setShelfStatus(saved.storageWarning || `Saved "${doc.chapter}" to your shelf.`);
  };

  const handleDeleteCustomDoc = async (id: string) => {
    const next = await deleteCustomChapterAsync(id);
    setCustomChapters(next);
    if (selectedChapterId === id) {
      setSelectedChapterId(BUILTIN_CHAPTERS[0].id);
    }
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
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
      setVoiceError(
        'Voice input is supported on Chrome and Edge. Please type your doubt below.'
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        let fullText = '';
        for (let i = 0; i < event.results.length; i++) {
          fullText += event.results[i][0].transcript + ' ';
        }
        setQuestion(fullText.trim());
      };

      rec.onerror = (ev) => {
        setVoiceError(`Microphone error (${ev.error}). Please allow mic access or type instead.`);
        setListening(false);
      };

      rec.onend = () => setListening(false);

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setVoiceError('Could not start microphone.');
      setListening(false);
    }
  };

  const sendDoubtTurn = async (promptOverride?: string, mode: 'ai' | 'offline' = 'ai') => {
    setAiError(null);
    const cleanPrompt = (promptOverride ?? question).trim();
    const attachment = pendingAttachment;

    if (!cleanPrompt && !attachment) {
      setAiError('Type a question, use the microphone, or attach a textbook photo / PDF first.');
      return;
    }

    // Persist attachment into IndexedDB shelf when requested
    let activeDoc = selectedChapter;
    if (attachment && saveAttachmentToShelf) {
      const activeSubj =
        subjectFilter !== 'ALL' ? subjectFilter : selectedChapter.subject || 'General';
      const newDoc: ChapterDoc = {
        id: `custom_${Date.now()}`,
        boardTag: profile.board,
        stateTag: profile.state,
        gradeBand: studentBand,
        subject: activeSubj,
        chapter: attachment.chapterTitle,
        summary: attachment.isScannedPdf
          ? `Scanned PDF (${attachment.pageCount || 1} page(s))`
          : attachment.extractedText
          ? attachment.extractedText.slice(0, 120)
          : `Attached photo (${attachment.name})`,
        content:
          attachment.extractedText ||
          `Textbook page attachment "${attachment.name}" for ${activeSubj}.`,
        sourceType: 'uploaded',
        imageBase64: attachment.imageBase64,
        imageMimeType: attachment.imageMimeType,
        pdfPageCount: attachment.pageCount,
        createdAt: new Date().toISOString(),
      };
      const saved = await saveCustomChapterAsync(newDoc);
      setCustomChapters(saved.chapters);
      setSelectedChapterId(newDoc.id);
      activeDoc = newDoc;
      if (saved.storageWarning) setShelfStatus(saved.storageWarning);
    }

    const displayPrompt =
      cleanPrompt || `Explain the concepts and questions shown in "${attachment?.name}".`;

    const attachmentPreviewUrl =
      attachment?.imageBase64 && attachment.imageMimeType
        ? `data:${attachment.imageMimeType};base64,${attachment.imageBase64}`
        : undefined;

    const studentTurn: DoubtChatTurn = {
      id: `ds_${Date.now()}`,
      role: 'student',
      text: displayPrompt,
      attachmentPreviewUrl,
      attachmentLabel: attachment?.name,
    };

    const prevTurnsSnapshot = turns;
    const optimisticTurns = [...turns, studentTurn];
    setTurns(optimisticTurns);
    if (!promptOverride) setQuestion('');
    setPendingAttachment(null);

    if (mode === 'offline') {
      const offlineChapter: ChapterDoc =
        attachment && !saveAttachmentToShelf
          ? {
              ...activeDoc,
              chapter: attachment.chapterTitle,
              content: attachment.extractedText || activeDoc.content,
            }
          : activeDoc;

      const offlineAns = solveDoubtOffline(displayPrompt, offlineChapter);
      const replyId = `dt_${Date.now()}`;
      setTurns((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'teacher',
          text: offlineAns.explanation,
          answer: offlineAns,
        },
      ]);
      if (autoSpeakReplies) speakTurnAnswer(replyId, offlineAns, false);
      return;
    }

    setLoadingAi(true);
    try {
      const combinedChapterContent = [
        activeDoc.content,
        attachment && !saveAttachmentToShelf && attachment.extractedText
          ? `\nAttached File Notes (${attachment.name}):\n${attachment.extractedText}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const effectiveImageB64 = attachment?.imageBase64 || activeDoc.imageBase64;
      const effectiveImageMime = attachment?.imageMimeType || activeDoc.imageMimeType;

      const res = await fetch('/api/doubt-solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: displayPrompt,
          subject: activeDoc.subject,
          chapter: activeDoc.chapter,
          standard: profile.standard,
          board: boardDisplay,
          state: profile.country ? `${profile.state}, ${profile.country}` : profile.state,
          areaLocality: profile.areaLocality,
          city: profile.city,
          schoolName: profile.schoolName,
          studentName: profile.studentName,
          weakSubjects: weakSubjectsList,
          subjectsSummary,
          avgFocusScore: prediction.avgFocusScore,
          chapterContent: combinedChapterContent,
          imageBase64: effectiveImageB64,
          imageMimeType: effectiveImageMime,
          previousTurns: prevTurnsSnapshot.slice(-6).map((t) => ({
            role: t.role,
            text: t.answer
              ? `${t.answer.diagnosis} ${t.answer.explanation}`
              : t.text,
          })),
        }),
      });

      const data = await safeReadJson(res);
      if (!res.ok) {
        setTurns(prevTurnsSnapshot);
        if (!promptOverride) setQuestion(cleanPrompt);
        if (attachment) setPendingAttachment(attachment);
        setAiError(
          typeof data.error === 'string'
            ? data.error
            : `AI Doubt Agent failed (HTTP ${res.status}). Your question is preserved—tap Retry.`
        );
        return;
      }

      const ans: DoubtAnswer = {
        source: 'gemini',
        diagnosis: String(data.diagnosis || ''),
        explanation: String(data.explanation || ''),
        howToStudy: String(data.howToStudy || ''),
        memorySteps: Array.isArray(data.memorySteps) ? (data.memorySteps as string[]) : [],
        practiceCheck: String(data.practiceCheck || ''),
        suggestedFollowUps: Array.isArray(data.suggestedFollowUps)
          ? (data.suggestedFollowUps as string[])
          : [],
      };

      const replyId = `dt_${Date.now()}`;
      setTurns((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'teacher',
          text: ans.explanation,
          answer: ans,
        },
      ]);
      if (autoSpeakReplies) speakTurnAnswer(replyId, ans, false);
    } catch (err) {
      setTurns(prevTurnsSnapshot);
      if (!promptOverride) setQuestion(cleanPrompt);
      if (attachment) setPendingAttachment(attachment);
      setAiError(
        err instanceof Error && err.message
          ? `Connection error (${err.message}). Your message is preserved—retry or use Offline Search.`
          : 'Unable to reach AI Doubt Agent right now. Retry or use Offline Search.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const quickStarterPrompts = useMemo(
    () => [
      `Explain "${selectedChapter.chapter}" in simple step-by-step words`,
      `Give me one solved board-exam question from "${selectedChapter.chapter}"`,
      `List the key formulas and common mistakes in "${selectedChapter.chapter}"`,
    ],
    [selectedChapter.chapter]
  );

  return (
    <div className="space-y-5">
      {/* Compact Context Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-900">
            Books &amp; Multi-Turn AI Doubt Studio
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
            <span>{profile.studentName}</span>
            <span aria-hidden="true">·</span>
            <span>{profile.standard}</span>
            <span aria-hidden="true">·</span>
            <span>{boardDisplay}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {profile.board === 'STATE'
                ? `${coverage.stateSpecificCount} ${stateDetails.shortCode} State + ${coverage.boardCoreCount} NCERT`
                : `${coverage.boardCoreCount} Core`}
              {coverage.uploadedCount > 0 ? ` · ${coverage.uploadedCount} Uploaded` : ''}
              {coverage.aiGeneratedCount > 0 ? ` · ${coverage.aiGeneratedCount} AI Notes` : ''}
            </span>
          </div>
        </div>
        {weakSubjectsList && (
          <div className="text-xs text-amber-800 font-medium tabular-nums">
            Focus priority: {weakSubjectsList}
          </div>
        )}
      </div>

      {/* Two-Zone Studio: Textbook Shelf (Left) + Multi-Turn Doubt Chat (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT ZONE: Textbook Shelf & Inline Reader */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Textbook Shelf</h3>
              <p className="text-xs text-slate-500">
                {showAllBoards ? 'Showing all boards & classes' : `${studentBand} · ${boardDisplay}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllBoards((v) => !v)}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              {showAllBoards ? 'Filter to My Class' : 'Browse All Boards'}
            </button>
          </div>

          {/* Search & Subject Filter */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                aria-label="Filter books by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="sm:col-span-5 min-h-[40px] px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
              >
                <option value="ALL">All Subjects</option>
                {subjectOptions.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>

              <div className="sm:col-span-7 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chapter or topic..."
                  className="w-full min-h-[40px] pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                />
              </div>
            </div>
          </div>

          {/* Chapter List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border-t border-b border-slate-200">
            {filteredShelfChapters.length === 0 ? (
              <div className="py-5 px-2 text-center space-y-3">
                <p className="text-xs text-slate-600">
                  No pre-installed chapter matched{' '}
                  <span className="font-semibold text-slate-900">
                    &ldquo;{searchQuery || subjectFilter}&rdquo;
                  </span>{' '}
                  on your shelf yet.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={generatingNotes}
                    onClick={() =>
                      handleGenerateMissingNotes(
                        searchQuery.trim() || `${subjectFilter} Core Summary`,
                        subjectFilter !== 'ALL' ? subjectFilter : genSubject
                      )
                    }
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {generatingNotes
                        ? 'Generating Notes...'
                        : `Generate AI Notes for "${searchQuery.trim() || subjectFilter}"`}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              filteredShelfChapters.map((doc) => {
                const active = selectedChapter.id === doc.id;
                const originLabel =
                  doc.sourceType === 'uploaded'
                    ? 'Uploaded'
                    : doc.sourceType === 'ai-generated'
                    ? 'AI Notes'
                    : doc.stateTag
                    ? `${doc.stateTag} State`
                    : `${doc.boardTag} Core`;

                return (
                  <div
                    key={doc.id}
                    className={`py-2.5 px-2.5 flex items-start justify-between gap-2 transition-colors ${
                      active ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedChapterId(doc.id)}
                      className="text-left flex-1 min-w-0 space-y-0.5"
                    >
                      <div
                        className={`text-xs font-semibold truncate ${
                          active ? 'text-blue-900' : 'text-slate-900'
                        }`}
                      >
                        {doc.chapter}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                        <span>{doc.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{originLabel}</span>
                        {doc.imageBase64 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Page Photo</span>
                          </>
                        )}
                      </div>
                    </button>

                    {(doc.sourceType === 'uploaded' || doc.sourceType === 'ai-generated') && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomDoc(doc.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                        aria-label={`Delete ${doc.chapter}`}
                        title="Remove from My Shelf"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Inline Active Chapter Reader (no nested card borders) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 min-w-0">
                <BookOpen className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                <span className="truncate">{selectedChapter.chapter}</span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {onLaunchTeacherForChapter && (
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchTeacherForChapter(selectedChapter.subject, selectedChapter.id)
                    }
                    className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Teach &amp; Q&amp;A</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowReaderBody((v) => !v)}
                  className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{showReaderBody ? 'Hide Notes' : 'Read Notes'}</span>
                  {showReaderBody ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{selectedChapter.summary}</p>

            {showReaderBody && (
              <div className="pt-2.5 border-t border-slate-200 space-y-3 max-h-64 overflow-y-auto pr-1">
                {selectedChapter.imageBase64 && selectedChapter.imageMimeType && (
                  <img
                    src={`data:${selectedChapter.imageMimeType};base64,${selectedChapter.imageBase64}`}
                    alt={`Textbook page for ${selectedChapter.chapter}`}
                    className="max-h-52 rounded-xl border border-slate-200 object-contain bg-white"
                  />
                )}
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                  {selectedChapter.content}
                </p>
              </div>
            )}
          </div>

          {/* Missing Chapter AI Generator + Manual Paste Drawer */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">
                Missing Chapter? Generate AI Study Notes
              </span>
              <button
                type="button"
                onClick={() => setShowManualAdd((v) => !v)}
                className="text-[11px] font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>{showManualAdd ? 'Hide Manual Form' : 'Paste Text Notes'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={genSubject}
                onChange={(e) => setGenSubject(e.target.value)}
                placeholder="Subject"
                aria-label="Subject for generated notes"
                className="sm:col-span-4 min-h-[40px] px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
              />
              <input
                type="text"
                value={genTopic}
                onChange={(e) => setGenTopic(e.target.value)}
                placeholder="Topic e.g. Carbon Compounds, Probability"
                aria-label="Chapter or topic name"
                className="sm:col-span-8 min-h-[40px] px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <button
              type="button"
              disabled={generatingNotes}
              onClick={() => handleGenerateMissingNotes(genTopic, genSubject)}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {generatingNotes
                  ? `Writing ${boardDisplay} Notes...`
                  : `Generate & Save ${profile.standard} Chapter Notes`}
              </span>
            </button>

            {showManualAdd && (
              <form
                onSubmit={handleSaveManualChapter}
                className="pt-3 border-t border-slate-200 space-y-2.5"
              >
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Custom chapter title..."
                  className="w-full min-h-[38px] px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                />
                <textarea
                  rows={3}
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Paste definitions, formulas, or book summary..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                />
                <button
                  type="submit"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-900"
                >
                  Save Pasted Chapter
                </button>
              </form>
            )}

            {shelfStatus && (
              <div className="p-2.5 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-600" />
                <span>{shelfStatus}</span>
              </div>
            )}

            {shelfError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{shelfError}</span>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT ZONE: Multi-Turn AI Doubt Chat + Direct Media Composer */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col space-y-4">
          {/* Chat Stage Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                AI Doubt Chat · {selectedChapter.subject}
              </div>
              <div className="text-xs text-slate-500 truncate">
                Grounded in: {selectedChapter.chapter}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (autoSpeakReplies && speakingTurnId) {
                    stopAllSweetSpeech();
                    setSpeakingTurnId(null);
                  }
                  setAutoSpeakReplies((v) => !v);
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${
                  autoSpeakReplies
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{autoSpeakReplies ? 'Auto-Read ON' : 'Sweet Voice Auto'}</span>
              </button>

              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stopAllSweetSpeech();
                    setSpeakingTurnId(null);
                    setTurns([]);
                    setAiError(null);
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>New Thread</span>
                </button>
              )}
            </div>
          </div>

          {/* Conversation Feed */}
          <div className="space-y-4 min-h-[280px] max-h-[520px] overflow-y-auto pr-1">
            {turns.length === 0 ? (
              <div className="py-6 space-y-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900">
                    Ask any doubt from &ldquo;{selectedChapter.chapter}&rdquo; or attach a page photo / PDF
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                    Ask follow-up questions anytime, snap a photo of a tough textbook question, or reply directly to practice checks. Replies support Sweet English Voice playback.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {quickStarterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={loadingAi}
                      onClick={() => sendDoubtTurn(prompt, 'ai')}
                      className="text-left px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-xs text-slate-800 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn, idx) => {
                const isLastTeacher = turn.role === 'teacher' && idx === turns.length - 1;
                if (turn.role === 'student') {
                  return (
                    <div key={turn.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl bg-blue-700 text-white px-4 py-3 text-sm space-y-2">
                        {turn.attachmentPreviewUrl && (
                          <img
                            src={turn.attachmentPreviewUrl}
                            alt={turn.attachmentLabel || 'Attached textbook page'}
                            className="max-h-44 rounded-lg bg-white object-contain border border-white/20"
                          />
                        )}
                        {!turn.attachmentPreviewUrl && turn.attachmentLabel && (
                          <div className="text-[11px] opacity-90 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            <span>Attached: {turn.attachmentLabel}</span>
                          </div>
                        )}
                        <p className="leading-relaxed whitespace-pre-line">{turn.text}</p>
                      </div>
                    </div>
                  );
                }

                const ans = turn.answer;
                const isSpeakingThis = speakingTurnId === turn.id;
                const followUps =
                  ans?.suggestedFollowUps && ans.suggestedFollowUps.length > 0
                    ? ans.suggestedFollowUps
                    : ['Explain simpler', 'Show a solved example'];

                return (
                  <div key={turn.id} className="flex justify-start">
                    <div className="max-w-[94%] rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-slate-900">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                        <span>
                          AI Doubt Agent ·{' '}
                          {ans?.source === 'offline-rag' ? 'Offline Chapter Match' : 'Personalized Tutor'}
                        </span>
                        {ans && (
                          <button
                            type="button"
                            onClick={() => speakTurnAnswer(turn.id, ans, true)}
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                          >
                            <Volume2 className={`w-3.5 h-3.5 ${isSpeakingThis ? 'animate-pulse' : ''}`} />
                            <span>{isSpeakingThis ? 'Stop' : 'Listen'}</span>
                          </button>
                        )}
                      </div>

                      {ans ? (
                        <div className="space-y-3">
                          <div className="text-xs font-semibold text-teal-800">
                            Concept Check: {ans.diagnosis}
                          </div>

                          <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                            {ans.explanation}
                          </p>

                          <div className="pt-2.5 border-t border-slate-200 space-y-1">
                            <div className="text-xs font-semibold text-blue-900">How to Study This</div>
                            <p className="text-xs text-slate-700 leading-relaxed">{ans.howToStudy}</p>
                          </div>

                          {ans.memorySteps.length > 0 && (
                            <div className="pt-2.5 border-t border-slate-200 space-y-1.5">
                              <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                                <span>Key Memory Steps</span>
                              </div>
                              <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                                {ans.memorySteps.map((step, i) => (
                                  <li key={i}>{step}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {ans.practiceCheck && (
                            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 space-y-1.5">
                              <div>
                                <span className="font-semibold">Quick Self-Check:</span> {ans.practiceCheck}
                              </div>
                              {isLastTeacher && (
                                <button
                                  type="button"
                                  onClick={() => setQuestion('My answer to the self-check: ')}
                                  className="text-[11px] font-semibold text-blue-700 hover:underline"
                                >
                                  Reply to this Self-Check →
                                </button>
                              )}
                            </div>
                          )}

                          {isLastTeacher && !loadingAi && (
                            <div className="pt-1 flex flex-wrap gap-1.5">
                              {followUps.map((f) => (
                                <button
                                  key={f}
                                  type="button"
                                  onClick={() => sendDoubtTurn(f, 'ai')}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-blue-50 hover:border-blue-200 text-[11px] font-medium text-slate-800 transition-colors"
                                >
                                  {f}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm leading-relaxed whitespace-pre-line">{turn.text}</p>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {loadingAi && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  Analyzing chapter context and preparing your step-by-step explanation...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Live Camera Capture Inline Box */}
          {snapCamOpen && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900">
                  Snap Textbook Page or Handwritten Problem
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = snapFacing === 'environment' ? 'user' : 'environment';
                      setSnapFacing(next);
                      openSnapCamera(next);
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{snapFacing === 'environment' ? 'Rear Cam' : 'Front Cam'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopSnapCamera}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              <div className="relative w-full max-w-md mx-auto aspect-[4/3] bg-slate-950 rounded-xl overflow-hidden border border-slate-200">
                <video
                  ref={snapVideoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={captureBookPagePhoto}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture &amp; Attach to Doubt Chat</span>
                </button>
              </div>
            </div>
          )}

          {snapCamError && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-center justify-between gap-2">
              <span>{snapCamError}</span>
              <button
                type="button"
                onClick={() => setSnapCamError(null)}
                className="font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {voiceError && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
              {voiceError}
            </div>
          )}

          {aiError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2 flex-1 min-w-[180px]">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{aiError}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => sendDoubtTurn(undefined, 'ai')}
                  disabled={loadingAi}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-900 font-medium hover:bg-rose-100 whitespace-nowrap"
                >
                  Retry AI
                </button>
                <button
                  type="button"
                  onClick={() => sendDoubtTurn(undefined, 'offline')}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-700 text-white font-medium hover:bg-rose-800 whitespace-nowrap"
                >
                  Offline Search
                </button>
              </div>
            </div>
          )}

          {/* Unified Composer with Direct Photo / PDF Attachment */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            {pendingAttachment && (
              <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {pendingAttachment.imageBase64 && pendingAttachment.imageMimeType ? (
                    <img
                      src={`data:${pendingAttachment.imageMimeType};base64,${pendingAttachment.imageBase64}`}
                      alt={pendingAttachment.name}
                      className="w-11 h-11 rounded-lg object-cover border border-blue-200 bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-white border border-blue-200 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-blue-700" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-blue-950 truncate">
                      {pendingAttachment.name}
                    </div>
                    <div className="text-[11px] text-blue-800">
                      {pendingAttachment.isScannedPdf
                        ? `Scanned PDF · Page 1 preview ready for AI Vision`
                        : pendingAttachment.extractedText
                        ? `${pendingAttachment.extractedText.length} characters ready`
                        : 'Compressed photo ready for AI Vision'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAttachmentToShelf}
                      onChange={(e) => setSaveAttachmentToShelf(e.target.checked)}
                      className="rounded border-blue-300"
                    />
                    <span>Save to Shelf</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    className="text-xs font-medium text-rose-700 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendDoubtTurn(undefined, 'ai');
                }
              }}
              placeholder="Ask a doubt, type a follow-up, or attach a textbook photo / PDF..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openSnapCamera('environment')}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5 text-blue-700" />
                  <span>Snap Photo</span>
                </button>

                <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                  <Paperclip className="w-3.5 h-3.5 text-blue-700" />
                  <span>{processingFile ? 'Reading File...' : 'Attach Photo / PDF'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf,.txt,.md"
                    onChange={handleAttachFile}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    listening
                      ? 'bg-rose-600 text-white'
                      : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5 text-blue-700" />
                  )}
                  <span>{listening ? 'Stop Mic' : 'Speak'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingAi}
                  onClick={() => sendDoubtTurn(undefined, 'offline')}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Offline Search</span>
                </button>

                <button
                  type="button"
                  disabled={loadingAi || processingFile}
                  onClick={() => sendDoubtTurn(undefined, 'ai')}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{loadingAi ? 'Solving...' : 'Ask AI Doubt'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
