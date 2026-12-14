import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  LogIn,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import heroStudyIllustration from '../assets/images/student_study_hero_1796915419404.jpg';
import {
  BOARDS,
  GLOBAL_COUNTRIES_AND_REGIONS,
  GRADING_SCALES,
  GradingScaleKey,
  INDIAN_STATES_AND_BOARDS,
  STANDARDS,
  STREAMS,
  StudentProfile,
  defaultSubjectsFor,
  getDisplayBoardName,
  getPassThresholdPercent,
  getStateBoardDetails,
} from '../lib/boards';
import { buildNewProfile } from '../lib/studentStorage';

interface StudentOnboardingFormProps {
  existingProfiles?: StudentProfile[];
  onSelectExisting?: (id: string) => void;
  onCreateProfile: (profile: StudentProfile) => void;
  onLoadSampleStudent: () => void;
  onCancel?: () => void;
  isFirstTime?: boolean;
}

interface DraftSubject {
  subject: string;
  currentScore: number;
  maxScore: number;
  targetScore: number;
  examDate: string;
  difficulty: number;
}

function defaultExamDateISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 45);
  return d.toISOString().slice(0, 10);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const StudentOnboardingForm: React.FC<StudentOnboardingFormProps> = ({
  existingProfiles = [],
  onSelectExisting,
  onCreateProfile,
  onLoadSampleStudent,
  onCancel,
  isFirstTime = false,
}) => {
  const [loggerName, setLoggerName] = useState<string>('');
  const [studentName, setStudentName] = useState<string>('');
  const [country, setCountry] = useState<string>('India');
  const [state, setState] = useState<string>('Maharashtra');
  const [customRegion, setCustomRegion] = useState<string>('');
  const [areaLocality, setAreaLocality] = useState<string>('');
  const [board, setBoard] = useState<string>('STATE');
  const [customBoard, setCustomBoard] = useState<string>('');
  const [standard, setStandard] = useState<string>('Class 10 (Board)');
  const [stream, setStream] = useState<string>(STREAMS[0]);
  const [city, setCity] = useState<string>('');
  const [schoolName, setSchoolName] = useState<string>('');
  const [gradingScale, setGradingScale] = useState<GradingScaleKey>('percentage');
  const [dailyHours, setDailyHours] = useState<number>(3.5);
  const [formError, setFormError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  const [subjects, setSubjects] = useState<DraftSubject[]>(() =>
    defaultSubjectsFor('Class 10 (Board)', STREAMS[0]).map((s) => ({
      subject: s,
      currentScore: 68,
      maxScore: 100,
      targetScore: 88,
      examDate: defaultExamDateISO(),
      difficulty: 3,
    }))
  );

  const syncStarterSubjects = (nextStd: string, nextStream: string, nextScale: GradingScaleKey) => {
    const maxVal = GRADING_SCALES[nextScale].defaultMax;
    const names = defaultSubjectsFor(nextStd, nextStream);
    setSubjects(
      names.map((name) => ({
        subject: name,
        currentScore: Number((maxVal * 0.68).toFixed(1)),
        maxScore: maxVal,
        targetScore: Number((maxVal * 0.88).toFixed(1)),
        examDate: defaultExamDateISO(),
        difficulty: 3,
      }))
    );
  };

  const showStreamSelector =
    standard.startsWith('Class 11') ||
    standard.startsWith('Class 12') ||
    standard.startsWith('Undergraduate');

  const resolvedRegion = country === 'India' ? state : customRegion.trim() || country;
  const stateBoardInfo = getStateBoardDetails(state);
  const activeBoardLabel = getDisplayBoardName(board, resolvedRegion, customBoard, country);
  const passThreshold = getPassThresholdPercent(board, resolvedRegion);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!studentName.trim()) {
      setFormError('Please enter your full student name to sign in and set up your study desk.');
      return;
    }
    if (board === 'CUSTOM' && !customBoard.trim()) {
      setFormError('Please enter your custom regional or international board name.');
      return;
    }

    const validSubjects = subjects.filter((s) => s.subject.trim().length > 0);
    if (validSubjects.length === 0) {
      setFormError('Please keep at least one subject with current and target marks.');
      return;
    }

    const profile = buildNewProfile({
      loggerName: loggerName.trim() || 'Self / Parent',
      studentName,
      country,
      state: resolvedRegion,
      areaLocality,
      board,
      customBoard,
      standard,
      stream,
      city,
      schoolName,
      gradingScale,
      dailyHours,
      initialSubjects: validSubjects,
    });
    onCreateProfile(profile);
  };

  return (
    <div className="space-y-6">
      {/* Charming 2-Column Welcome Hero */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Personalized Study Workspace · All Boards &amp; States</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              {isFirstTime
                ? 'Welcome to Your Personal Study Desk'
                : 'Sign In or Add Another Student Profile'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              Select your state and education board—like{' '}
              <span className="font-medium text-slate-900">
                {country === 'India' ? stateBoardInfo.boardName : 'CBSE, IB, or State Boards'}
              </span>
              —to unlock pre-installed state textbooks, AI Study Agent doubt solving, textbook photo scanning, and live focus coaching.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onLoadSampleStudent}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-blue-700" />
              <span>Try Sample Student</span>
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Back to Dashboard
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-100 min-h-[220px] relative">
          {!imgFailed ? (
            <img
              src={heroStudyIllustration}
              alt="Cozy academic study desk with stacked textbooks, open notebook, lamp, and plant"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:h-full"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-50 via-slate-50 to-teal-50 text-center">
              <BookOpen className="w-10 h-10 text-blue-700 mb-2" />
              <span className="text-sm font-semibold text-slate-800">
                State Books &amp; AI Study Desk
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Existing Saved Profiles Quick Sign-In */}
      {existingProfiles.length > 0 && onSelectExisting && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <LogIn className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Quick Sign In to Saved Profiles
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {existingProfiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectExisting(p.id)}
                className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 text-left transition-all flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-display font-bold text-xs flex items-center justify-center shrink-0">
                  {getInitials(p.studentName)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {p.studentName}
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {p.board === 'STATE' ? `${p.state} State Board` : p.board} · {p.standard}
                  </div>
                  {p.schoolName && (
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {p.schoolName}
                    </div>
                  )}
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Full Student Login & Registration Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Student Registration &amp; Subject Marks
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            When you select your state (for example, Maharashtra), the Education Board and pre-installed books automatically adapt to that state.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Student Full Name *
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Ananya Deshmukh"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Parent / Mentor Name (Optional)
              </label>
              <input
                type="text"
                value={loggerName}
                onChange={(e) => setLoggerName(e.target.value)}
                placeholder="e.g. Sanjay Deshmukh"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Class / Standard / Year *
              </label>
              <select
                value={standard}
                onChange={(e) => {
                  const nextStd = e.target.value;
                  setStandard(nextStd);
                  syncStarterSubjects(nextStd, stream, gradingScale);
                }}
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {STANDARDS.map((std) => (
                  <option key={std} value={std}>
                    {std}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Country / Region
              </label>
              <select
                value={country}
                onChange={(e) => {
                  const nextCountry = e.target.value;
                  setCountry(nextCountry);
                  if (nextCountry !== 'India' && board === 'STATE') {
                    setBoard('IB');
                  }
                }}
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {GLOBAL_COUNTRIES_AND_REGIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {country === 'India' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  State / Union Territory *
                </label>
                <select
                  value={state}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setState(nextState);
                  }}
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  {INDIAN_STATES_AND_BOARDS.map((s) => (
                    <option key={s.state} value={s.state}>
                      {s.state}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  State / Province / Region *
                </label>
                <input
                  type="text"
                  value={customRegion}
                  onChange={(e) => setCustomRegion(e.target.value)}
                  placeholder="e.g. California / Ontario / London"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Education Board *
              </label>
              <select
                value={board}
                onChange={(e) => {
                  const next = e.target.value;
                  setBoard(next);
                  const found = BOARDS.find((b) => b.id === next);
                  if (found) {
                    setGradingScale(found.defaultScale);
                    syncStarterSubjects(standard, stream, found.defaultScale);
                  }
                }}
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {BOARDS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id === 'STATE' && country === 'India'
                      ? `${state} State Board — ${stateBoardInfo.boardName}`
                      : b.name}
                  </option>
                ))}
              </select>
            </div>

            {board === 'CUSTOM' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Custom Board Name *
                </label>
                <input
                  type="text"
                  value={customBoard}
                  onChange={(e) => setCustomBoard(e.target.value)}
                  placeholder="Enter exact board name"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Area / District / Locality
              </label>
              <input
                type="text"
                value={areaLocality}
                onChange={(e) => setAreaLocality(e.target.value)}
                placeholder="e.g. Dadar West / Kothrud"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Mumbai / Pune"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                School / College Name
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="e.g. Balmohan Vidyamandir"
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>

            {showStreamSelector && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Stream / Specialization
                </label>
                <select
                  value={stream}
                  onChange={(e) => {
                    const nextStream = e.target.value;
                    setStream(nextStream);
                    syncStarterSubjects(standard, nextStream, gradingScale);
                  }}
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  {STREAMS.map((st) => (
                    <option key={st} value={st}>
                      {st}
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
                value={gradingScale}
                onChange={(e) => {
                  const nextScale = e.target.value as GradingScaleKey;
                  setGradingScale(nextScale);
                  syncStarterSubjects(standard, stream, nextScale);
                }}
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {Object.values(GRADING_SCALES).map((sc) => (
                  <option key={sc.key} value={sc.key}>
                    {sc.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Daily Self-Study Hours ({dailyHours}h/day)
              </label>
              <input
                type="range"
                min={1}
                max={10}
                step={0.5}
                value={dailyHours}
                onChange={(e) => setDailyHours(Number(e.target.value))}
                className="w-full mt-2 accent-blue-700"
              />
            </div>
          </div>

          {/* Dynamic State-Linked Board & Textbook Confirmation */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
            <div className="space-y-0.5">
              <div>
                <span className="font-semibold text-slate-900">Linked Board &amp; Curriculum:</span>{' '}
                {activeBoardLabel} · Pass mark <span className="font-mono">{passThreshold}%</span>
              </div>
              {country === 'India' && (
                <div className="text-slate-500">
                  {board === 'STATE'
                    ? `Pre-installed textbooks linked to ${stateBoardInfo.textbookPublisher} (${state})`
                    : `Selected ${board} in ${state} (${stateBoardInfo.shortCode} state books also accessible anytime)`}
                  {areaLocality ? ` · Area: ${areaLocality}` : ''}
                  {schoolName ? ` · ${schoolName}` : ''}
                </div>
              )}
            </div>

            {country === 'India' && board !== 'STATE' && (
              <button
                type="button"
                onClick={() => setBoard('STATE')}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-blue-600 text-xs font-medium text-blue-700 whitespace-nowrap"
              >
                Use {state} State Board ({stateBoardInfo.shortCode})
              </button>
            )}
          </div>

          {/* Subject Marks Grid */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Current &amp; Target Subject Marks
                </h3>
                <p className="text-xs text-slate-500">
                  Enter your latest test or term marks per subject along with your final exam goal.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSubjects((prev) => [
                    ...prev,
                    {
                      subject: '',
                      currentScore: 60,
                      maxScore: GRADING_SCALES[gradingScale].defaultMax,
                      targetScore: 85,
                      examDate: defaultExamDateISO(),
                      difficulty: 3,
                    },
                  ])
                }
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                + Add Subject Row
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Subject</th>
                    <th className="py-2.5 px-2 font-medium">Current Score</th>
                    <th className="py-2.5 px-2 font-medium">Max Marks</th>
                    <th className="py-2.5 px-2 font-medium">Target Score</th>
                    <th className="py-2.5 px-2 font-medium">Exam Date</th>
                    <th className="py-2.5 px-2 font-medium">Difficulty (1-5)</th>
                    <th className="py-2.5 px-2 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((row, idx) => (
                    <tr key={idx}>
                      <td className="p-2 min-w-[160px]">
                        <input
                          type="text"
                          value={row.subject}
                          placeholder="Subject name"
                          onChange={(e) => {
                            const val = e.target.value;
                            setSubjects((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, subject: val } : item))
                            );
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-900"
                        />
                      </td>
                      <td className="p-2 w-24">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          value={row.currentScore}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setSubjects((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, currentScore: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2 w-24">
                        <input
                          type="number"
                          step="1"
                          min={1}
                          value={row.maxScore}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setSubjects((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, maxScore: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2 w-24">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          value={row.targetScore}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setSubjects((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, targetScore: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2 w-36">
                        <input
                          type="date"
                          value={row.examDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSubjects((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, examDate: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </td>
                      <td className="p-2 w-24">
                        <select
                          value={row.difficulty}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setSubjects((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, difficulty: val } : item))
                            );
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                        >
                          {[1, 2, 3, 4, 5].map((d) => (
                            <option key={d} value={d}>
                              {d}/5
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2 text-right">
                        {subjects.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSubjects((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-rose-600 hover:text-rose-800 px-2 py-1"
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
              {formError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium flex items-center gap-2 transition-colors"
            >
              {isFirstTime ? <Check className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              <span>Sign In &amp; Open Study Dashboard</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
