import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Camera,
  CheckCircle2,
  GraduationCap,
} from 'lucide-react';
import { SubjectMasteryBreakdownItem } from '../lib/boards';

interface SubjectMasteryBreakdownChartProps {
  items: SubjectMasteryBreakdownItem[];
  passThreshold: number;
  onLaunchTeacher: (subject: string) => void;
  onLaunchFocusCamera: (subject: string) => void;
}

type MasteryChartMode = 'bullet' | 'pillars' | 'effort';

function statusTone(status: SubjectMasteryBreakdownItem['status']): {
  barHex: string;
  textClass: string;
  badgeSurface: string;
} {
  if (status === 'Urgent Attention') {
    return {
      barHex: '#dc2626',
      textClass: 'text-rose-700',
      badgeSurface: 'bg-rose-50 border-rose-200 text-rose-900',
    };
  }
  if (status === 'Needs Focus') {
    return {
      barHex: '#2563eb',
      textClass: 'text-amber-700',
      badgeSurface: 'bg-amber-50 border-amber-200 text-amber-900',
    };
  }
  return {
    barHex: '#0d9488',
    textClass: 'text-teal-700',
    badgeSurface: 'bg-teal-50 border-teal-200 text-teal-900',
  };
}

export const SubjectMasteryBreakdownChart: React.FC<SubjectMasteryBreakdownChartProps> = ({
  items,
  passThreshold,
  onLaunchTeacher,
  onLaunchFocusCamera,
}) => {
  const [mode, setMode] = useState<MasteryChartMode>('bullet');
  const [selectedSubject, setSelectedSubject] = useState<string>(
    () => items[0]?.subject || ''
  );

  const activeItem = useMemo(() => {
    if (items.length === 0) return null;
    return items.find((i) => i.subject === selectedSubject) || items[0];
  }, [items, selectedSubject]);

  const strongest = useMemo(() => {
    if (items.length === 0) return null;
    return [...items].sort((a, b) => b.compositeMasteryPct - a.compositeMasteryPct)[0];
  }, [items]);

  const highestPriority = useMemo(() => {
    if (items.length === 0) return null;
    return [...items].sort((a, b) => b.gapPct - a.gapPct)[0];
  }, [items]);

  const avgComposite = useMemo(() => {
    if (items.length === 0) return 0;
    return Math.round(
      items.reduce((sum, i) => sum + i.compositeMasteryPct, 0) / items.length
    );
  }, [items]);

  const maxMinutesScale = useMemo(() => {
    return Math.max(
      60,
      ...items.map((i) => Math.max(i.focusMinutes, i.allocatedMinutesPerDay))
    );
  }, [items]);

  if (items.length === 0) {
    return null;
  }

  // SVG dimensions for Bullet & 3-Pillar Split modes
  const svgWidth = 600;
  const padL = 136;
  const padR = 54;
  const padT = 26;
  const padB = 28;
  const plotW = svgWidth - padL - padR;
  const rowH = mode === 'pillars' ? 54 : 44;
  const svgHeight = padT + padB + items.length * rowH;

  const passX = padL + (Math.min(100, Math.max(0, passThreshold)) / 100) * plotW;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Header + Segmented View Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              Detailed Subject-Wise Mastery Breakdown
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span>Combines current marks, AI Teacher Q&amp;A scores, and Focus Camera engagement</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Composite Avg: <strong className="text-slate-800">{avgComposite}%</strong>
            </span>
            {strongest && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Strongest: <strong className="text-teal-700">{strongest.subject}</strong>
                </span>
              </>
            )}
            {highestPriority && highestPriority.gapPct > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Largest Target Gap:{' '}
                  <strong className="text-amber-700">
                    {highestPriority.subject} ({highestPriority.gapPct}%)
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setMode('bullet')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'bullet'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Exam vs Target
          </button>
          <button
            type="button"
            onClick={() => setMode('pillars')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'pillars'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            3-Pillar Split
          </button>
          <button
            type="button"
            onClick={() => setMode('effort')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'effort'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Focus &amp; Gap
          </button>
        </div>
      </div>

      {/* Main Split: Left Visual Breakdown Chart + Right Selected Subject Deep-Dive */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Chart Stage */}
        <div className="lg:col-span-7 space-y-3">
          {mode === 'bullet' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                    <span>On Track</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                    <span>Needs Focus</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" />
                    <span>Urgent</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-300 inline-block" />
                    <span>Projected Gain</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-0.5 h-3 bg-slate-900 dark:bg-slate-200 inline-block" />
                    <span>Target Goal</span>
                  </span>
                </div>
                <span className="text-slate-400">Click any row to inspect</span>
              </div>

              <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto overflow-visible">
                {[0, 25, 50, 75, 100].map((tick) => {
                  const x = padL + (tick / 100) * plotW;
                  return (
                    <g key={tick}>
                      <line
                        x1={x}
                        y1={padT - 6}
                        x2={x}
                        y2={svgHeight - padB + 4}
                        className="stroke-slate-200 dark:stroke-slate-700"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={svgHeight - 8}
                        textAnchor="middle"
                        className="fill-slate-400 text-[10px] font-mono tabular-nums"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {/* Pass Threshold vertical dashed line */}
                <line
                  x1={passX}
                  y1={padT - 8}
                  x2={passX}
                  y2={svgHeight - padB + 4}
                  className="stroke-amber-600 dark:stroke-amber-400"
                  strokeDasharray="4 3"
                  strokeWidth={1.3}
                />
                <text
                  x={passX}
                  y={14}
                  textAnchor="middle"
                  className="fill-amber-700 dark:fill-amber-300 text-[10px] font-mono font-semibold tabular-nums"
                >
                  Pass {passThreshold}%
                </text>

                {items.map((item, idx) => {
                  const yCenter = padT + idx * rowH + rowH / 2;
                  const isSelected = activeItem?.subject === item.subject;
                  const tone = statusTone(item.status);
                  const curW = (Math.min(100, Math.max(0, item.currentPct)) / 100) * plotW;
                  const projW = (Math.min(100, Math.max(0, item.projectedPct)) / 100) * plotW;
                  const targetX = padL + (Math.min(100, Math.max(0, item.targetPct)) / 100) * plotW;

                  return (
                    <g
                      key={item.subject}
                      onClick={() => setSelectedSubject(item.subject)}
                      onMouseEnter={() => setSelectedSubject(item.subject)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <rect
                          x={2}
                          y={yCenter - rowH / 2 + 2}
                          width={svgWidth - 4}
                          height={rowH - 4}
                          rx={8}
                          className="fill-blue-50/90 dark:fill-slate-800/80"
                        />
                      )}

                      <text
                        x={padL - 10}
                        y={yCenter + 4}
                        textAnchor="end"
                        className={`text-[11px] ${
                          isSelected
                            ? 'fill-slate-900 dark:fill-white font-bold'
                            : 'fill-slate-700 dark:fill-slate-300 font-medium'
                        }`}
                      >
                        {item.subject.length > 18
                          ? `${item.subject.slice(0, 17)}…`
                          : item.subject}
                      </text>

                      {/* 0-100% backdrop track */}
                      <rect
                        x={padL}
                        y={yCenter - 8}
                        width={plotW}
                        height={16}
                        rx={4}
                        className="fill-slate-100 dark:fill-slate-800"
                      />

                      {/* Projected extension */}
                      <rect
                        x={padL}
                        y={yCenter - 8}
                        width={projW}
                        height={16}
                        rx={4}
                        fill="#a5b4fc"
                        opacity={0.75}
                      />

                      {/* Current score solid bar */}
                      <rect
                        x={padL}
                        y={yCenter - 6}
                        width={curW}
                        height={12}
                        rx={3}
                        fill={tone.barHex}
                      />

                      {/* Target score vertical marker */}
                      <line
                        x1={targetX}
                        y1={yCenter - 11}
                        x2={targetX}
                        y2={yCenter + 11}
                        className="stroke-slate-900 dark:stroke-slate-100"
                        strokeWidth={2}
                      />

                      {/* Composite mastery % right label */}
                      <text
                        x={svgWidth - 8}
                        y={yCenter + 4}
                        textAnchor="end"
                        className="fill-slate-900 dark:fill-slate-100 text-[11px] font-mono font-bold tabular-nums"
                      >
                        {item.compositeMasteryPct}%
                      </text>
                    </g>
                  );
                })}
              </svg>
            </>
          )}

          {mode === 'pillars' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block" />
                    <span>Exam Score</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                    <span>AI Teacher Q&amp;A</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                    <span>Camera Focus</span>
                  </span>
                </div>
                <span className="text-slate-400">Dashed bar = not logged yet</span>
              </div>

              <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto overflow-visible">
                {[0, 25, 50, 75, 100].map((tick) => {
                  const x = padL + (tick / 100) * plotW;
                  return (
                    <g key={tick}>
                      <line
                        x1={x}
                        y1={padT - 8}
                        x2={x}
                        y2={svgHeight - padB + 4}
                        className="stroke-slate-200 dark:stroke-slate-700"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={svgHeight - 8}
                        textAnchor="middle"
                        className="fill-slate-400 text-[10px] font-mono tabular-nums"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {items.map((item, idx) => {
                  const yTop = padT + idx * rowH;
                  const yCenter = yTop + rowH / 2;
                  const isSelected = activeItem?.subject === item.subject;
                  const examW = (Math.min(100, item.currentPct) / 100) * plotW;
                  const qaW =
                    item.teacherMasteryAvg !== null
                      ? (Math.min(100, item.teacherMasteryAvg) / 100) * plotW
                      : 0;
                  const focusW =
                    item.focusEngagementAvg !== null
                      ? (Math.min(100, item.focusEngagementAvg) / 100) * plotW
                      : 0;

                  return (
                    <g
                      key={item.subject}
                      onClick={() => setSelectedSubject(item.subject)}
                      onMouseEnter={() => setSelectedSubject(item.subject)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <rect
                          x={2}
                          y={yTop + 2}
                          width={svgWidth - 4}
                          height={rowH - 4}
                          rx={8}
                          className="fill-blue-50/90 dark:fill-slate-800/80"
                        />
                      )}

                      <text
                        x={padL - 10}
                        y={yCenter + 4}
                        textAnchor="end"
                        className={`text-[11px] ${
                          isSelected
                            ? 'fill-slate-900 dark:fill-white font-bold'
                            : 'fill-slate-700 dark:fill-slate-300 font-medium'
                        }`}
                      >
                        {item.subject.length > 18
                          ? `${item.subject.slice(0, 17)}…`
                          : item.subject}
                      </text>

                      {/* Pillar 1: Exam */}
                      <rect
                        x={padL}
                        y={yTop + 10}
                        width={plotW}
                        height={8}
                        rx={2}
                        className="fill-slate-100 dark:fill-slate-800"
                      />
                      <rect x={padL} y={yTop + 10} width={examW} height={8} rx={2} fill="#1d4ed8" />

                      {/* Pillar 2: AI Teacher Q&A */}
                      {item.teacherMasteryAvg !== null ? (
                        <>
                          <rect
                            x={padL}
                            y={yTop + 22}
                            width={plotW}
                            height={8}
                            rx={2}
                            className="fill-slate-100 dark:fill-slate-800"
                          />
                          <rect x={padL} y={yTop + 22} width={qaW} height={8} rx={2} fill="#0d9488" />
                        </>
                      ) : (
                        <rect
                          x={padL}
                          y={yTop + 22}
                          width={plotW * 0.25}
                          height={8}
                          rx={2}
                          fill="none"
                          className="stroke-slate-300 dark:stroke-slate-600"
                          strokeDasharray="3 2"
                        />
                      )}

                      {/* Pillar 3: Focus Camera */}
                      {item.focusEngagementAvg !== null ? (
                        <>
                          <rect
                            x={padL}
                            y={yTop + 34}
                            width={plotW}
                            height={8}
                            rx={2}
                            className="fill-slate-100 dark:fill-slate-800"
                          />
                          <rect
                            x={padL}
                            y={yTop + 34}
                            width={focusW}
                            height={8}
                            rx={2}
                            fill="#d97706"
                          />
                        </>
                      ) : (
                        <rect
                          x={padL}
                          y={yTop + 34}
                          width={plotW * 0.25}
                          height={8}
                          rx={2}
                          fill="none"
                          className="stroke-slate-300 dark:stroke-slate-600"
                          strokeDasharray="3 2"
                        />
                      )}

                      <text
                        x={svgWidth - 8}
                        y={yCenter + 4}
                        textAnchor="end"
                        className="fill-slate-900 dark:fill-slate-100 text-[11px] font-mono font-bold tabular-nums"
                      >
                        {item.compositeMasteryPct}%
                      </text>
                    </g>
                  );
                })}
              </svg>
            </>
          )}

          {mode === 'effort' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>Focused Minutes Logged vs Daily Budget &amp; Target Gap</span>
                <span className="text-slate-400">Click row to inspect</span>
              </div>
              <div className="divide-y divide-slate-100">
                {items.map((item) => {
                  const isSelected = activeItem?.subject === item.subject;
                  const loggedPct = Math.min(
                    100,
                    Math.round((item.focusMinutes / maxMinutesScale) * 100)
                  );
                  const budgetPct = Math.min(
                    100,
                    Math.round((item.allocatedMinutesPerDay / maxMinutesScale) * 100)
                  );
                  return (
                    <button
                      key={item.subject}
                      type="button"
                      onClick={() => setSelectedSubject(item.subject)}
                      onMouseEnter={() => setSelectedSubject(item.subject)}
                      className={`w-full text-left py-2.5 px-3 rounded-xl transition-colors space-y-1.5 ${
                        isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">{item.subject}</span>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-slate-600">
                          <span>{item.focusMinutes}m logged</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.allocatedMinutesPerDay}m/d plan</span>
                          <span aria-hidden="true">·</span>
                          <span className={statusTone(item.status).textClass}>
                            {item.gapPct > 0 ? `${item.gapPct}% gap` : 'At target'}
                          </span>
                        </div>
                      </div>
                      <div className="relative h-3 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-blue-200 rounded-full"
                          style={{ width: `${budgetPct}%` }}
                          title={`Daily recommended budget: ${item.allocatedMinutesPerDay}m`}
                        />
                        <div
                          className="absolute inset-y-0 left-0 bg-teal-600 rounded-full"
                          style={{ width: `${loggedPct}%` }}
                          title={`Focus Camera logged: ${item.focusMinutes}m`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Selected Subject Mastery Inspector */}
        {activeItem && (
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Selected Subject Mastery</div>
                <h4 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                  {activeItem.subject}
                </h4>
              </div>

              <div className="text-right">
                <div className="text-2xl font-bold font-mono tabular-nums text-blue-700">
                  {activeItem.compositeMasteryPct}%
                </div>
                <div
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    statusTone(activeItem.status).textClass
                  }`}
                >
                  {activeItem.status === 'On Track' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>{activeItem.status}</span>
                </div>
              </div>
            </div>

            {/* 4-Metric Pillar Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-0.5">
                <div className="text-[11px] text-slate-500">Exam Score → Est.</div>
                <div className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                  {activeItem.currentPct}% → {activeItem.projectedPct}%
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500">
                  Goal {activeItem.targetPct}% ({activeItem.daysLeft}d left)
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-0.5">
                <div className="text-[11px] text-slate-500">AI Teacher Q&amp;A</div>
                <div className="font-mono tabular-nums font-bold text-teal-700 text-sm">
                  {activeItem.teacherMasteryAvg !== null
                    ? `${activeItem.teacherMasteryAvg}%`
                    : 'Not quizzed'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {activeItem.teacherChecksCount > 0
                    ? `${activeItem.teacherChecksCount} check(s) completed`
                    : 'Quiz to verify grasp'}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-0.5">
                <div className="text-[11px] text-slate-500">Focus Camera</div>
                <div className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                  {activeItem.focusEngagementAvg !== null
                    ? `${activeItem.focusEngagementAvg}% focus`
                    : `${activeItem.focusMinutes}m`}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500">
                  {activeItem.focusMinutes}m · {activeItem.sessionsCount} session(s)
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-0.5">
                <div className="text-[11px] text-slate-500">Daily Plan &amp; Blocks</div>
                <div className="font-mono tabular-nums font-bold text-blue-700 text-sm">
                  {activeItem.allocatedMinutesPerDay}m / day
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500">
                  {activeItem.totalBlocks > 0
                    ? `${activeItem.completedBlocks}/${activeItem.totalBlocks} blocks checked`
                    : `Difficulty ${activeItem.difficulty}/5`}
                </div>
              </div>
            </div>

            {/* Chapters & Latest Feedback from AI Teacher */}
            {activeItem.chaptersChecked.length > 0 && (
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Award className="w-3.5 h-3.5 text-teal-700" />
                  <span>Verified Chapters: {activeItem.chaptersChecked.join(' · ')}</span>
                </div>
                {activeItem.latestStrengths.length > 0 && (
                  <p className="text-[11px] text-teal-800">
                    <span className="font-semibold">Strength:</span>{' '}
                    {activeItem.latestStrengths[0]}
                  </p>
                )}
                {activeItem.latestRevisionTips.length > 0 && (
                  <p className="text-[11px] text-amber-800">
                    <span className="font-semibold">Next revision:</span>{' '}
                    {activeItem.latestRevisionTips[0]}
                  </p>
                )}
              </div>
            )}

            <div className="text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-800">Recommended Study Approach:</span>{' '}
              {activeItem.studyMethod}
            </div>

            {/* Direct Workspace Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onLaunchTeacher(activeItem.subject)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Quiz {activeItem.subject.split(' ')[0]}</span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchFocusCamera(activeItem.subject)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-blue-700" />
                <span>Focus Session</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
