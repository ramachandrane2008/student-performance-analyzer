/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Camera,
  GraduationCap,
  HeartHandshake,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { BoardWorkspace } from './components/BoardWorkspace';
import { CohortAnalyzerTabs } from './components/CohortAnalyzerTabs';
import { ParentAppShell } from './components/ParentAppShell';
import { StudentOnboardingForm } from './components/StudentOnboardingForm';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { StudentProfile } from './lib/boards';
import {
  createSampleStudentProfile,
  getActiveProfileId,
  loadProfiles,
  saveProfiles,
  setActiveProfileId,
} from './lib/studentStorage';
import {
  ThemeId,
  applyThemeToDocument,
  loadSavedTheme,
  saveThemePreference,
} from './lib/theme';
import { UciStudentRecord, generateDemoUciData, parseUciCsv } from './lib/uciData';
import { PredictionMode, trainUciModels } from './lib/uciModel';

type WorkspaceMode = 'student' | 'cohort';

function readLocationAppMode(): { isParentApp: boolean; initialCode: string } {
  if (typeof window === 'undefined') {
    return { isParentApp: false, initialCode: '' };
  }
  try {
    const pathname = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const parentCode = (params.get('parentCode') || '').trim().toUpperCase();
    const code = (params.get('code') || '').trim().toUpperCase();
    const appParam = (params.get('app') || '').trim().toLowerCase();
    const isParentRoute =
      pathname === '/parent' ||
      pathname.startsWith('/parent/') ||
      appParam === 'parent' ||
      Boolean(parentCode);
    return {
      isParentApp: isParentRoute,
      initialCode: parentCode || (isParentRoute ? code : ''),
    };
  } catch {
    return { isParentApp: false, initialCode: '' };
  }
}

export default function App() {
  // Theme preference (Cozy Pastel default)
  const [theme, setTheme] = useState<ThemeId>(() => loadSavedTheme());

  // Standalone Parent App vs Student App routing
  const [routeState, setRouteState] = useState<{ isParentApp: boolean; initialCode: string }>(() =>
    readLocationAppMode()
  );

  // Student Co-Pilot & Board Profiles state
  const [profiles, setProfiles] = useState<StudentProfile[]>(() => loadProfiles());
  const [activeId, setActiveId] = useState<string | null>(() => getActiveProfileId());
  const [showNewForm, setShowNewForm] = useState<boolean>(false);

  // Workspace switcher (Student App only has Student Desk + UCI ML Analyzer)
  const [workspace, setWorkspace] = useState<WorkspaceMode>('student');

  // UCI Cohort ML Analyzer state
  const [dataSource, setDataSource] = useState<'demo' | 'csv'>('demo');
  const [uploadedRecords, setUploadedRecords] = useState<UciStudentRecord[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [csvError, setCsvError] = useState<string | null>(null);
  const [predictionMode, setPredictionMode] = useState<PredictionMode>('with_grades');

  useEffect(() => {
    const onPopState = () => setRouteState(readLocationAppMode());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = routeState.isParentApp
      ? 'Parent Monitor — Live Study Companion'
      : 'Student Performance Analyzer';
  }, [routeState.isParentApp]);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    setActiveProfileId(activeId);
  }, [activeId]);

  const navigateToParentApp = (code?: string) => {
    const clean = (code || '').trim().toUpperCase();
    const nextUrl = clean ? `/parent?code=${encodeURIComponent(clean)}` : '/parent';
    try {
      window.history.pushState({}, '', nextUrl);
    } catch {
      // Ignore pushState restrictions
    }
    setRouteState({ isParentApp: true, initialCode: clean });
  };

  const navigateToStudentApp = () => {
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // Ignore pushState restrictions
    }
    setRouteState({ isParentApp: false, initialCode: '' });
  };

  const activeProfile = useMemo(() => {
    if (!activeId || profiles.length === 0) return null;
    return profiles.find((p) => p.id === activeId) || null;
  }, [profiles, activeId]);

  const demoRecords = useMemo(() => generateDemoUciData(395, 42), []);
  const activeRecords =
    dataSource === 'csv' && uploadedRecords ? uploadedRecords : demoRecords;
  const isDemo = !(dataSource === 'csv' && uploadedRecords);
  const datasetName = isDemo
    ? 'Synthetic UCI Demo (395 rows)'
    : uploadedFileName || 'Uploaded UCI CSV';

  const modelBundle = useMemo(
    () => trainUciModels(activeRecords, predictionMode),
    [activeRecords, predictionMode]
  );

  const handleCreateProfile = (profile: StudentProfile) => {
    setProfiles((prev) => [profile, ...prev]);
    setActiveId(profile.id);
    setShowNewForm(false);
    setWorkspace('student');
  };

  const handleLoadSampleStudent = () => {
    const existingSample = profiles.find((p) => p.id === 'student_demo_cbse');
    if (existingSample) {
      setActiveId(existingSample.id);
      setShowNewForm(false);
      return;
    }
    const sample = createSampleStudentProfile();
    setProfiles((prev) => [sample, ...prev]);
    setActiveId(sample.id);
    setShowNewForm(false);
  };

  const handleUpdateProfile = (updated: StudentProfile) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setCsvError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseUciCsv(text);
      setUploadedRecords(parsed);
      setUploadedFileName(file.name);
      setDataSource('csv');
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    }
  };

  // Dedicated Standalone Parent Monitor App (/parent)
  if (routeState.isParentApp) {
    return (
      <ParentAppShell
        initialCode={routeState.initialCode}
        theme={theme}
        onChangeTheme={setTheme}
        onSwitchToStudentApp={navigateToStudentApp}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (Student Study Workspace) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 bg-white border-r border-slate-200 p-5 space-y-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 leading-tight">
            Student Performance Analyzer
          </span>
        </div>

        {/* Primary Workspace Selector */}
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Workspace</div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => setWorkspace('student')}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-left transition-colors ${
                workspace === 'student'
                  ? 'bg-blue-50 text-blue-800 border border-blue-200'
                  : 'text-slate-700 hover:bg-slate-100 border border-transparent'
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>Student Boards &amp; Focus Cam</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspace('cohort')}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-left transition-colors ${
                workspace === 'cohort'
                  ? 'bg-blue-50 text-blue-800 border border-blue-200'
                  : 'text-slate-700 hover:bg-slate-100 border border-transparent'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>5-Tab UCI ML Analyzer</span>
            </button>
          </div>
        </div>

        {/* UI Theme Selector */}
        <div className="pt-3 border-t border-slate-200">
          <ThemeSwitcher theme={theme} onChangeTheme={setTheme} />
        </div>

        {/* Contextual Sidebar Controls */}
        {workspace === 'student' ? (
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Student Profiles</span>
              <div className="flex items-center gap-2">
                {activeProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(null);
                      setShowNewForm(false);
                    }}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Sign Out
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewForm(true)}
                  className="text-xs font-medium text-blue-700 hover:text-blue-900 flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>
            </div>

            {profiles.length === 0 ? (
              <p className="text-xs text-slate-500">
                No student logged yet. Complete the onboarding form or load a sample student.
              </p>
            ) : (
              <div className="space-y-1.5">
                {profiles.map((p) => {
                  const selected = activeProfile?.id === p.id && !showNewForm;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setActiveId(p.id);
                        setShowNewForm(false);
                      }}
                      className={`w-full px-3 py-2 rounded-lg text-left border transition-colors ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{p.studentName}</div>
                      <div
                        className={`text-[11px] truncate ${
                          selected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {p.board === 'STATE' ? `${p.state} State Board` : p.board} · {p.standard}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 space-y-1">
              <div className="font-semibold text-slate-800">Worldwide Board Coverage</div>
              <p>Supports CBSE, ICSE/ISC, IB, IGCSE, US/UK/AUS/SG boards, University degrees, and all 28 Indian States.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-5 pt-4 border-t border-slate-200">
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500">UCI Dataset Source</div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setDataSource('demo')}
                  className={`w-full min-h-[38px] px-3 py-2 rounded-lg text-xs font-medium text-left border ${
                    isDemo
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Synthetic Demo Mode (395)
                </button>

                <label className="w-full min-h-[38px] px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 flex items-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {uploadedFileName ? `CSV: ${uploadedFileName}` : 'Upload student-mat.csv'}
                  </span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {csvError && (
                <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
                  {csvError}
                </div>
              )}
              <p className="text-[11px] text-slate-500">
                Supports semicolon (<code className="font-mono">;</code>) or comma-separated UCI CSV files with G1, G2, G3 (0–20).
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500">ML Prediction Mode</div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setPredictionMode('early')}
                  className={`w-full px-3 py-2 rounded-lg text-xs text-left border ${
                    predictionMode === 'early'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-medium">Early Warning (no G1/G2)</div>
                  <div
                    className={`text-[11px] ${
                      predictionMode === 'early' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Habits & background only
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPredictionMode('with_grades')}
                  className={`w-full px-3 py-2 rounded-lg text-xs text-left border ${
                    predictionMode === 'with_grades'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-medium">With Previous Grades (G1, G2)</div>
                  <div
                    className={`text-[11px] ${
                      predictionMode === 'with_grades' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Higher mid-term accuracy
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Standalone Parent Companion App Footer Link */}
        <div className="mt-auto pt-4 border-t border-slate-200">
          <a
            href="/parent"
            onClick={(e) => {
              e.preventDefault();
              navigateToParentApp();
            }}
            className="w-full min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 flex items-center justify-between gap-2 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <HeartHandshake className="w-3.5 h-3.5 text-blue-700" />
              <span>Parent Companion App</span>
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
          </a>
        </div>
      </aside>

      {/* Mobile Top Bar (Compact <= 56px, Student App only) */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <GraduationCap className="w-5 h-5 text-blue-700 shrink-0" />
          <span className="font-display font-bold text-xs sm:text-sm text-slate-900 truncate">
            Student Performance Analyzer
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setWorkspace('student')}
            className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap ${
              workspace === 'student'
                ? 'bg-blue-700 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            Student
          </button>
          <button
            type="button"
            onClick={() => setWorkspace('cohort')}
            className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap ${
              workspace === 'cohort'
                ? 'bg-blue-700 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            UCI ML
          </button>
          <ThemeSwitcher theme={theme} onChangeTheme={setTheme} compact />
        </div>
      </header>

      {/* Mobile Quick Controls Strip */}
      <div className="lg:hidden px-4 pt-3 flex flex-wrap items-center justify-between gap-2">
        {workspace === 'student' ? (
          <>
            {profiles.length > 0 && (
              <select
                value={activeProfile?.id || ''}
                onChange={(e) => {
                  setActiveId(e.target.value);
                  setShowNewForm(false);
                }}
                className="min-h-[40px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white flex-1 min-w-[160px]"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.studentName} ({p.board === 'STATE' ? `${p.state} Board` : p.board})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800 whitespace-nowrap"
            >
              + New Student
            </button>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2 w-full">
            <label className="min-h-[40px] px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800 flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadedFileName ? 'CSV Loaded' : 'Upload UCI CSV'}</span>
              <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" />
            </label>
            <select
              value={predictionMode}
              onChange={(e) => setPredictionMode(e.target.value as PredictionMode)}
              className="min-h-[40px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white flex-1"
            >
              <option value="with_grades">Mode: With G1 & G2</option>
              <option value="early">Mode: Early Warning (no grades)</option>
            </select>
          </div>
        )}
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {workspace === 'student' && (!activeProfile || showNewForm) && (
          <div className="space-y-4">
            {!activeProfile && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-slate-700">
                  <Users className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>
                    Sign in as a student below, explore the <strong>5-tab UCI Cohort ML Analyzer</strong>, or launch the separate <strong>Parent Monitor App</strong>.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigateToParentApp()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800 whitespace-nowrap inline-flex items-center gap-1.5"
                  >
                    <HeartHandshake className="w-3.5 h-3.5" />
                    <span>Parent App (/parent)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspace('cohort')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap"
                  >
                    Open 5-Tab UCI Overview
                  </button>
                </div>
              </div>
            )}

            <StudentOnboardingForm
              isFirstTime={!activeProfile}
              existingProfiles={profiles}
              onSelectExisting={(id) => {
                setActiveId(id);
                setShowNewForm(false);
              }}
              onCreateProfile={handleCreateProfile}
              onLoadSampleStudent={handleLoadSampleStudent}
              onCancel={activeProfile ? () => setShowNewForm(false) : undefined}
            />
          </div>
        )}

        {activeProfile && !showNewForm && workspace === 'student' && (
          <BoardWorkspace
            profile={activeProfile}
            onUpdateProfile={handleUpdateProfile}
            onRequestNewStudent={() => {
              setActiveId(null);
              setShowNewForm(false);
            }}
          />
        )}

        {workspace === 'cohort' && (
          <CohortAnalyzerTabs
            records={activeRecords}
            isDemo={isDemo}
            datasetName={datasetName}
            predictionMode={predictionMode}
            modelBundle={modelBundle}
          />
        )}
      </main>
    </div>
  );
}
