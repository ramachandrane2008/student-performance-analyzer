import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Flame, Target, TrendingUp } from 'lucide-react';
import { StudyConsistencySnapshot, StudyHeatmapDay } from '../lib/boards';

interface StudyConsistencyHeatmapProps {
  snapshot: StudyConsistencySnapshot;
  studentFirstName?: string;
  viewerRole?: 'student' | 'parent';
  onQuickStartStudy?: () => void;
}

function formatDurationCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function formatReadableDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function cellToneClasses(day: StudyHeatmapDay, isToday: boolean, isSelected: boolean): string {
  if (day.isFuture) {
    return 'bg-transparent border border-dashed border-slate-200 dark:border-slate-700 opacity-35 cursor-default';
  }
  let base =
    'bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 hover:border-slate-400';
  if (day.intensity === 1) {
    base =
      'bg-teal-100 border border-teal-200 dark:bg-teal-950 dark:border-teal-800 hover:border-teal-400';
  } else if (day.intensity === 2) {
    base =
      'bg-teal-300 border border-teal-400 dark:bg-teal-800 dark:border-teal-600 hover:border-teal-600';
  } else if (day.intensity === 3) {
    base =
      'bg-teal-500 border border-teal-600 dark:bg-teal-600 dark:border-teal-400 hover:border-teal-800';
  } else if (day.intensity === 4) {
    base =
      'bg-teal-700 border border-teal-800 dark:bg-teal-400 dark:border-teal-300 hover:border-slate-900';
  }

  const focusRing = isSelected
    ? 'ring-2 ring-blue-700 ring-offset-1 dark:ring-offset-slate-900'
    : isToday
    ? 'ring-1 ring-slate-900/50 dark:ring-slate-300/60'
    : '';
  return `${base} ${focusRing}`;
}

export const StudyConsistencyHeatmap: React.FC<StudyConsistencyHeatmapProps> = ({
  snapshot,
  studentFirstName = 'Student',
  viewerRole = 'student',
  onQuickStartStudy,
}) => {
  const [rangeWeeks, setRangeWeeks] = useState<8 | 12>(12);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(snapshot.todayKey);

  const weekColumns = useMemo(() => {
    const allWeeks: StudyHeatmapDay[][] = [];
    for (let i = 0; i < snapshot.days.length; i += 7) {
      allWeeks.push(snapshot.days.slice(i, i + 7));
    }
    return rangeWeeks === 8 ? allWeeks.slice(-8) : allWeeks;
  }, [snapshot.days, rangeWeeks]);

  const monthLabels = useMemo(() => {
    let lastMonth = '';
    return weekColumns.map((col, idx) => {
      const firstReal = col.find((d) => !d.isFuture) || col[0];
      if (!firstReal) return '';
      const [y, m, d] = firstReal.date.split('-').map((n) => parseInt(n, 10));
      const dt = new Date(y, m - 1, d);
      const monthName = dt.toLocaleDateString(undefined, { month: 'short' });
      if (monthName !== lastMonth || idx === 0) {
        lastMonth = monthName;
        return monthName;
      }
      return '';
    });
  }, [weekColumns]);

  const inspectedDay = useMemo(() => {
    return (
      snapshot.days.find((d) => d.date === selectedDateKey && !d.isFuture) ||
      snapshot.days.find((d) => d.date === snapshot.todayKey) ||
      snapshot.days.filter((d) => !d.isFuture).slice(-1)[0] ||
      null
    );
  }, [snapshot.days, snapshot.todayKey, selectedDateKey]);

  const weekDeltaMinutes = snapshot.thisWeekMinutes - snapshot.lastWeekMinutes;
  const maxWeeklyBarMinutes = useMemo(() => {
    const weeklyTarget = snapshot.dailyTargetMinutes * 5;
    return Math.max(60, weeklyTarget, ...snapshot.weeklyBars.map((w) => w.totalMinutes));
  }, [snapshot.weeklyBars, snapshot.dailyTargetMinutes]);

  const weeklyGoalMinutes = snapshot.dailyTargetMinutes * 5;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Header Zone */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              Weekly Study Streak &amp; Consistency Heatmap
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span>
              {viewerRole === 'parent'
                ? `${studentFirstName}'s study cadence across Focus Camera, schedule checkmarks & Q&A`
                : 'Tracks daily Focus Camera sessions, checked schedule blocks & AI Teacher Q&A'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Daily goal: {formatDurationCompact(snapshot.dailyTargetMinutes)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {snapshot.daysTargetMet84d} goal days in 12w
            </span>
          </div>
        </div>

        {/* Segmented Range Selector */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setRangeWeeks(8)}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              rangeWeeks === 8
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            8 Weeks
          </button>
          <button
            type="button"
            onClick={() => setRangeWeeks(12)}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              rangeWeeks === 12
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            12 Weeks
          </button>
        </div>
      </div>

      {/* 4-KPI Streak & Consistency Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className={`p-3.5 rounded-xl border ${
            snapshot.currentStreakDays > 0
              ? 'bg-teal-50 border-teal-200'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <span>Current Daily Streak</span>
            <Flame
              className={`w-4 h-4 shrink-0 ${
                snapshot.currentStreakDays > 0 ? 'text-teal-700' : 'text-slate-400'
              }`}
            />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {snapshot.currentStreakDays} {snapshot.currentStreakDays === 1 ? 'day' : 'days'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            Best streak: {snapshot.longestStreakDays} days
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <span>This Week Focus</span>
            <TrendingUp className="w-4 h-4 text-blue-700 shrink-0" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {formatDurationCompact(snapshot.thisWeekMinutes)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            {snapshot.thisWeekActiveDays}/7 active ·{' '}
            {weekDeltaMinutes >= 0
              ? `+${formatDurationCompact(weekDeltaMinutes)}`
              : `-${formatDurationCompact(Math.abs(weekDeltaMinutes))}`}{' '}
            vs last wk
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <span>Weekly Habit Streak</span>
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                snapshot.activeWeekStreak > 0 ? 'text-teal-700' : 'text-slate-400'
              }`}
            />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {snapshot.activeWeekStreak} {snapshot.activeWeekStreak === 1 ? 'week' : 'weeks'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Weeks with ≥3 study days</div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <span>30-Day Consistency</span>
            <Target className="w-4 h-4 text-teal-700 shrink-0" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-teal-700 mt-1">
            {snapshot.consistencyPct30d}%
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            {snapshot.activeDays30d} of 30 days studied
          </div>
        </div>
      </div>

      {/* Main Analytics Split: Calendar Heatmap Matrix + 8-Week Weekly Bar Trend */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start pt-1">
        {/* Left: Mon-Sun Heatmap Grid */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Daily Consistency Grid ({rangeWeeks} Weeks · Mon–Sun)
            </span>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <span>Less</span>
              <span
                title="0m studied"
                className="w-3.5 h-3.5 rounded-[3px] bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 inline-block"
              />
              <span
                title="1-24m studied"
                className="w-3.5 h-3.5 rounded-[3px] bg-teal-100 border border-teal-200 dark:bg-teal-950 dark:border-teal-800 inline-block"
              />
              <span
                title="25-59m studied"
                className="w-3.5 h-3.5 rounded-[3px] bg-teal-300 border border-teal-400 dark:bg-teal-800 dark:border-teal-600 inline-block"
              />
              <span
                title="60-119m studied"
                className="w-3.5 h-3.5 rounded-[3px] bg-teal-500 border border-teal-600 dark:bg-teal-600 dark:border-teal-400 inline-block"
              />
              <span
                title="120m+ deep study"
                className="w-3.5 h-3.5 rounded-[3px] bg-teal-700 border border-teal-800 dark:bg-teal-400 dark:border-teal-300 inline-block"
              />
              <span>More</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-flex flex-col gap-1.5 min-w-max">
              {/* Month Header Row */}
              <div className="flex items-center gap-1.5 pl-8">
                {weekColumns.map((col, idx) => (
                  <div
                    key={col[0]?.date || idx}
                    className="w-5 sm:w-6 text-[10px] font-medium text-slate-500 whitespace-nowrap"
                  >
                    {monthLabels[idx]}
                  </div>
                ))}
              </div>

              {/* 7 Weekday Rows across Week Columns */}
              <div className="flex items-start gap-2">
                <div className="flex flex-col gap-1.5 text-[10px] font-medium text-slate-400 w-6 pt-0.5 select-none">
                  <span className="h-5 sm:h-6 flex items-center">Mon</span>
                  <span className="h-5 sm:h-6 flex items-center opacity-0">Tue</span>
                  <span className="h-5 sm:h-6 flex items-center">Wed</span>
                  <span className="h-5 sm:h-6 flex items-center opacity-0">Thu</span>
                  <span className="h-5 sm:h-6 flex items-center">Fri</span>
                  <span className="h-5 sm:h-6 flex items-center opacity-0">Sat</span>
                  <span className="h-5 sm:h-6 flex items-center">Sun</span>
                </div>

                <div className="flex items-start gap-1.5">
                  {weekColumns.map((col, wIdx) => (
                    <div key={col[0]?.date || wIdx} className="flex flex-col gap-1.5">
                      {col.map((day) => {
                        const isToday = day.date === snapshot.todayKey;
                        const isSelected = inspectedDay?.date === day.date;
                        const label = day.isFuture
                          ? `${formatReadableDay(day.date)}: Upcoming`
                          : `${formatReadableDay(day.date)}: ${day.effectiveMinutes}m studied (${day.completedBlocks} blocks checked, ${day.sessionsCount} camera sessions, ${day.teacherChecksCount} Q&A)`;

                        return (
                          <button
                            key={day.date}
                            type="button"
                            disabled={day.isFuture}
                            aria-label={label}
                            title={label}
                            onMouseEnter={() => {
                              if (!day.isFuture) setSelectedDateKey(day.date);
                            }}
                            onFocus={() => {
                              if (!day.isFuture) setSelectedDateKey(day.date);
                            }}
                            onClick={() => {
                              if (!day.isFuture) setSelectedDateKey(day.date);
                            }}
                            className={`w-5 h-5 sm:w-6 sm:h-6 rounded-[4px] transition-colors ${cellToneClasses(
                              day,
                              isToday,
                              isSelected
                            )}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Selected Day Breakdown Strip */}
          {inspectedDay && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-900">
                  {formatReadableDay(inspectedDay.date)}
                  {inspectedDay.date === snapshot.todayKey ? ' (Today)' : ''}
                </div>
                {inspectedDay.intensity === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    No study activity logged on this day yet. Complete a schedule block, start Focus Camera, or finish an AI Teacher check-in.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-600">
                    <span className="font-semibold text-teal-700">
                      Total: {formatDurationCompact(inspectedDay.effectiveMinutes)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Camera: {inspectedDay.focusedMinutes}m</span>
                    <span aria-hidden="true">·</span>
                    <span>Blocks Checked: {inspectedDay.completedBlocks}</span>
                    <span aria-hidden="true">·</span>
                    <span>Teacher Q&amp;A: {inspectedDay.teacherChecksCount}</span>
                    {inspectedDay.avgEngagement !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Focus Score: {inspectedDay.avgEngagement}%</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {snapshot.totalActiveDays84d === 0 &&
                viewerRole === 'student' &&
                onQuickStartStudy && (
                  <button
                    type="button"
                    onClick={onQuickStartStudy}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    Start Study Session
                  </button>
                )}
            </div>
          )}
        </div>

        {/* Right: 8-Week Study Volume & Active-Day Consistency Bars */}
        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">8-Week Weekly Study Rhythm</span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              Target ≥ {formatDurationCompact(weeklyGoalMinutes)}/wk
            </span>
          </div>

          <div className="h-36 flex items-end justify-between gap-2 pt-4 pb-1 border-b border-slate-200">
            {snapshot.weeklyBars.map((wk) => {
              const heightPct =
                wk.totalMinutes > 0
                  ? Math.max(8, Math.min(100, Math.round((wk.totalMinutes / maxWeeklyBarMinutes) * 100)))
                  : 4;
              const hitGoal = wk.activeDays >= 3 || wk.totalMinutes >= weeklyGoalMinutes;
              return (
                <div
                  key={wk.weekStartDate}
                  className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group"
                  title={`${wk.weekLabel}: ${formatDurationCompact(wk.totalMinutes)} across ${wk.activeDays}/7 days (${wk.completedBlocks} blocks, ${wk.sessionsCount} camera sessions)`}
                >
                  <span className="text-[10px] font-mono tabular-nums text-slate-600 mb-1 truncate max-w-full">
                    {wk.totalMinutes > 0 ? formatDurationCompact(wk.totalMinutes) : '0m'}
                  </span>
                  <div className="w-full max-w-[28px] flex-1 flex items-end justify-center">
                    <div
                      className={`w-full rounded-t-md transition-all duration-200 ${
                        wk.totalMinutes === 0
                          ? 'bg-slate-200 dark:bg-slate-700'
                          : hitGoal
                          ? 'bg-teal-600 dark:bg-teal-500'
                          : 'bg-blue-700 dark:bg-indigo-500'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-start justify-between gap-2 text-center">
            {snapshot.weeklyBars.map((wk) => (
              <div key={wk.weekStartDate} className="flex-1 min-w-0 space-y-0.5">
                <div className="text-[10px] font-medium text-slate-700 truncate">
                  {wk.weekLabel}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-500">
                  {wk.activeDays}/7d
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                <span>Consistent (≥3d/wk)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block" />
                <span>Building up</span>
              </span>
            </div>
            <span className="font-mono tabular-nums text-slate-500">
              12w total: {formatDurationCompact(snapshot.totalFocusedMinutes84d)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
