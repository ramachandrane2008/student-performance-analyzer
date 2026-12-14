import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  CheckCheck,
  Clock,
  Edit3,
  ListTodo,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  StudentProfile,
  StudyTaskBlock,
  addMinutesToTimeString,
  buildInitialStudyTaskBlocks,
  formatTime12h,
  reflowScheduleTimeBlocks,
} from '../lib/boards';

interface StudyScheduleBuilderProps {
  profile: StudentProfile;
  blocks: StudyTaskBlock[];
  startTime: string;
  onChangeSchedule: (nextBlocks: StudyTaskBlock[], nextStartTime?: string, toggledBlock?: StudyTaskBlock) => void;
  onStartFocusBlock?: (block: StudyTaskBlock) => void;
}

type ScheduleFilter = 'all' | 'remaining' | 'completed';

function formatMinutesPretty(totalMins: number): string {
  const safe = Math.max(0, Math.round(totalMins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export const StudyScheduleBuilder: React.FC<StudyScheduleBuilderProps> = ({
  profile,
  blocks,
  startTime,
  onChangeSchedule,
  onStartFocusBlock,
}) => {
  const subjectOptions = useMemo(() => {
    const names = profile.subjects.map((s) => s.subject);
    return names.length > 0 ? names : ['Mathematics', 'Science', 'English'];
  }, [profile.subjects]);

  const [filter, setFilter] = useState<ScheduleFilter>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>(subjectOptions[0]);
  const [customSubject, setCustomSubject] = useState<string>('');
  const [taskTitle, setTaskTitle] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number>(40);
  const [breakMinutes, setBreakMinutes] = useState<number>(10);
  const [priority, setPriority] = useState<StudyTaskBlock['priority']>('Needs Focus');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = blocks.length;
    const completed = blocks.filter((b) => b.completed).length;
    const totalStudyMins = blocks.reduce((acc, b) => acc + b.durationMinutes, 0);
    const completedStudyMins = blocks
      .filter((b) => b.completed)
      .reduce((acc, b) => acc + b.durationMinutes, 0);
    const remainingStudyMins = Math.max(0, totalStudyMins - completedStudyMins);
    const totalSpanMins = blocks.reduce(
      (acc, b) => acc + b.durationMinutes + (b.breakMinutes || 0),
      0
    );
    const finishTime =
      total > 0
        ? addMinutesToTimeString(
            blocks[total - 1].startTime,
            blocks[total - 1].durationMinutes
          )
        : startTime;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const budgetMins = Math.round(profile.dailyHours * 60);

    return {
      total,
      completed,
      remainingCount: total - completed,
      totalStudyMins,
      completedStudyMins,
      remainingStudyMins,
      totalSpanMins,
      finishTime,
      completionPct,
      budgetMins,
    };
  }, [blocks, startTime, profile.dailyHours]);

  const visibleBlocks = useMemo(() => {
    if (filter === 'remaining') return blocks.filter((b) => !b.completed);
    if (filter === 'completed') return blocks.filter((b) => b.completed);
    return blocks;
  }, [blocks, filter]);

  const handleStartTimeChange = (nextStart: string) => {
    if (!nextStart) return;
    const reflowed = reflowScheduleTimeBlocks(blocks, nextStart);
    onChangeSchedule(reflowed, nextStart);
    setNotice(`Schedule time blocks shifted to begin at ${formatTime12h(nextStart)}.`);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSubj =
      selectedSubject === '__custom__' ? customSubject.trim() || 'Self-Study' : selectedSubject;
    const cleanTitle = taskTitle.trim() || `${cleanSubj} focused concept practice`;
    const safeDur = Math.max(5, Math.min(180, Number(durationMinutes) || 30));
    const safeBreak = Math.max(0, Math.min(45, Number(breakMinutes) || 0));

    const newBlock: StudyTaskBlock = {
      id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      order: blocks.length + 1,
      subject: cleanSubj,
      taskTitle: cleanTitle,
      startTime,
      durationMinutes: safeDur,
      breakMinutes: safeBreak,
      priority,
      completed: false,
      source: 'custom',
    };

    const nextBlocks = reflowScheduleTimeBlocks([...blocks, newBlock], startTime);
    onChangeSchedule(nextBlocks, startTime);
    setTaskTitle('');
    setNotice(`Added "${cleanTitle}" (${safeDur}m) to your daily time blocks.`);
  };

  const handleToggleComplete = (id: string) => {
    let changedBlock: StudyTaskBlock | undefined;
    const next = blocks.map((blk) => {
      if (blk.id !== id) return blk;
      const completed = !blk.completed;
      changedBlock = {
        ...blk,
        completed,
        completedAt: completed ? new Date().toISOString() : undefined,
      };
      return changedBlock;
    });
    onChangeSchedule(next, startTime, changedBlock);
  };

  const handleAdjustDuration = (id: string, delta: number) => {
    const updated = blocks.map((blk) =>
      blk.id === id
        ? { ...blk, durationMinutes: Math.max(5, Math.min(180, blk.durationMinutes + delta)) }
        : blk
    );
    onChangeSchedule(reflowScheduleTimeBlocks(updated, startTime), startTime);
  };

  const handleMoveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChangeSchedule(reflowScheduleTimeBlocks(copy, startTime), startTime);
  };

  const handleDeleteBlock = (id: string) => {
    const filtered = blocks.filter((b) => b.id !== id);
    onChangeSchedule(reflowScheduleTimeBlocks(filtered, startTime), startTime);
  };

  const handleSaveTitleEdit = (id: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    const next = blocks.map((b) => (b.id === id ? { ...b, taskTitle: trimmed } : b));
    onChangeSchedule(next, startTime);
    setEditingId(null);
  };

  const handleRebuildRecommended = () => {
    const fresh = buildInitialStudyTaskBlocks(profile, startTime);
    onChangeSchedule(fresh, startTime);
    setNotice('Rebuilt daily time blocks from your Exam Performance Forecast.');
  };

  const handleClearCheckmarks = () => {
    const reset = blocks.map((b) => ({ ...b, completed: false, completedAt: undefined }));
    onChangeSchedule(reset, startTime);
    setNotice('Reset all progress checkmarks for a fresh day.');
  };

  const handleCheckAll = () => {
    const nowIso = new Date().toISOString();
    const allDone = blocks.map((b) => ({
      ...b,
      completed: true,
      completedAt: b.completedAt || nowIso,
    }));
    onChangeSchedule(allDone, startTime);
    setNotice('Marked every study block complete.');
  };

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Progress Checkmarks</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1">
            {stats.completed}/{stats.total} done
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {stats.completionPct}% tasks checked off
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Time Blocked Today</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatMinutesPretty(stats.totalStudyMins)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            Daily goal: {formatMinutesPretty(stats.budgetMins)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Remaining Study</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {formatMinutesPretty(stats.remainingStudyMins)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {stats.remainingCount} blocks remaining
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Schedule Window</div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatTime12h(startTime)} → {formatTime12h(stats.finishTime)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            Includes breaks ({formatMinutesPretty(stats.totalSpanMins)} span)
          </div>
        </div>
      </div>

      {/* Visual Proportional Time-Block Timeline */}
      {blocks.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daily Time-Block Allocation &amp; Completion Timeline
              </h3>
              <p className="text-xs text-slate-500">
                Each bar width reflects the block&apos;s study minutes. Checked tasks shift to completed teal.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="schedule-day-start" className="text-slate-600 font-medium whitespace-nowrap">
                Day Starts:
              </label>
              <input
                id="schedule-day-start"
                type="time"
                value={startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
                className="min-h-[38px] px-2.5 py-1 border border-slate-300 rounded-lg font-mono text-xs bg-white"
              />
            </div>
          </div>

          <div className="flex w-full h-4 bg-slate-100 rounded-lg overflow-hidden gap-0.5">
            {blocks.map((blk) => {
              const widthPct = Math.max(
                4,
                (blk.durationMinutes / Math.max(1, stats.totalStudyMins)) * 100
              );
              const colorClass = blk.completed
                ? 'bg-teal-600'
                : blk.priority === 'Urgent Attention'
                ? 'bg-amber-500'
                : 'bg-blue-700';
              return (
                <button
                  key={blk.id}
                  type="button"
                  onClick={() => handleToggleComplete(blk.id)}
                  title={`${blk.order}. ${blk.subject} (${blk.durationMinutes}m) — ${
                    blk.completed ? 'Completed' : 'Click to mark done'
                  }`}
                  style={{ width: `${widthPct}%` }}
                  className={`h-full transition-opacity hover:opacity-85 ${colorClass}`}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                <span>Completed ({formatMinutesPretty(stats.completedStudyMins)})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block" />
                <span>Scheduled Focus</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                <span>Urgent Priority</span>
              </span>
            </div>
            <span className="font-mono tabular-nums">
              {stats.completed} of {stats.total} checked
            </span>
          </div>
        </div>
      )}

      {/* Two-Column Builder Workspace: Add Task Form (left 4 cols) + Interactive Task Checklist (right 8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Study Task Time-Block Form */}
        <form
          onSubmit={handleAddTask}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">Add Study Time Block</h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {subjectOptions.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
              <option value="Mock Test & Paper Review">Mock Test &amp; Paper Review</option>
              <option value="__custom__">Custom Subject / Activity...</option>
            </select>
          </div>

          {selectedSubject === '__custom__' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Custom Subject Name
              </label>
              <input
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="e.g. Organic Chemistry / Coding"
                className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Task / Chapter Goal
            </label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Ex 4.2 Quadratic Equations + 10 PYQs"
              className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Block Duration</span>
              <span className="font-mono tabular-nums">{durationMinutes} min</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[20, 30, 45, 60].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDurationMinutes(preset)}
                  className={`min-h-[36px] rounded-lg border text-xs font-mono font-medium transition-colors whitespace-nowrap ${
                    durationMinutes === preset
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>
            <input
              type="number"
              min={5}
              max={180}
              step={5}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 30)))}
              aria-label="Custom study duration in minutes"
              className="w-full min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Break After (min)
              </label>
              <select
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(Number(e.target.value))}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono"
              >
                <option value={0}>0m (None)</option>
                <option value={5}>5m break</option>
                <option value={10}>10m break</option>
                <option value={15}>15m break</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as StudyTaskBlock['priority'])}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Urgent Attention">Urgent</option>
                <option value="Needs Focus">Needs Focus</option>
                <option value="On Track">On Track</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Time Block</span>
          </button>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <button
              type="button"
              onClick={handleRebuildRecommended}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-700" />
              <span>Auto-Build from Exam Plan</span>
            </button>
          </div>
        </form>

        {/* Interactive Time-Blocked Checklist */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ListTodo className="w-4 h-4 text-blue-700" />
              <h3 className="text-base font-semibold text-slate-900">
                Today&apos;s Time-Blocked Study Tasks ({blocks.length})
              </h3>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'remaining', 'completed'] as ScheduleFilter[]).map((key) => {
                const count =
                  key === 'all'
                    ? stats.total
                    : key === 'remaining'
                    ? stats.remainingCount
                    : stats.completed;
                const label =
                  key === 'all' ? 'All' : key === 'remaining' ? 'To Do' : 'Completed';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      filter === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {notice && (
            <div className="px-3.5 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-center justify-between gap-2">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {visibleBlocks.length === 0 ? (
            <div className="py-10 text-center space-y-3 border border-dashed border-slate-200 rounded-xl">
              <Clock className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">
                {blocks.length === 0
                  ? 'No study blocks scheduled yet. Add a task on the left or auto-build from your Exam Forecast.'
                  : filter === 'remaining'
                  ? 'Every scheduled study block is checked off today.'
                  : 'No tasks completed yet — check off a block once finished.'}
              </p>
              {blocks.length === 0 && (
                <button
                  type="button"
                  onClick={handleRebuildRecommended}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto-Build Recommended Schedule</span>
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleBlocks.map((blk) => {
                const fullIdx = blocks.findIndex((item) => item.id === blk.id);
                const endTime = addMinutesToTimeString(blk.startTime, blk.durationMinutes);
                const isEditing = editingId === blk.id;

                return (
                  <div
                    key={blk.id}
                    className={`py-3.5 px-2.5 rounded-lg transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      blk.completed ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {/* Accessible Progress Checkmark Control */}
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={blk.completed}
                        aria-label={`Mark ${blk.subject}: ${blk.taskTitle} as ${
                          blk.completed ? 'incomplete' : 'completed'
                        }`}
                        onClick={() => handleToggleComplete(blk.id)}
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          blk.completed
                            ? 'bg-teal-600 border-teal-600 text-white'
                            : 'bg-white border-slate-300 text-transparent hover:border-blue-600'
                        }`}
                      >
                        <Check className="w-5 h-5" />
                      </button>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-mono tabular-nums font-semibold text-blue-700">
                            {formatTime12h(blk.startTime)} – {formatTime12h(endTime)}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${
                              blk.completed ? 'line-through text-slate-500' : 'text-slate-900'
                            }`}
                          >
                            {blk.order}. {blk.subject}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span
                            className={`font-medium ${
                              blk.completed
                                ? 'text-teal-700'
                                : blk.priority === 'Urgent Attention'
                                ? 'text-rose-700'
                                : blk.priority === 'Needs Focus'
                                ? 'text-amber-700'
                                : 'text-teal-700'
                            }`}
                          >
                            {blk.completed ? 'Done' : blk.priority}
                          </span>
                        </div>

                        {isEditing ? (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveTitleEdit(blk.id);
                                } else if (e.key === 'Escape') {
                                  setEditingId(null);
                                }
                              }}
                              className="flex-1 min-w-[180px] min-h-[36px] px-2.5 py-1 text-xs border border-slate-300 rounded-md"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTitleEdit(blk.id)}
                              className="min-h-[36px] px-3 py-1 rounded-md bg-blue-700 text-white text-xs font-medium"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="min-h-[36px] px-2.5 py-1 rounded-md border border-slate-300 text-xs text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <span className={blk.completed ? 'line-through opacity-75' : ''}>
                              {blk.taskTitle}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(blk.id);
                                setEditingTitle(blk.taskTitle);
                              }}
                              aria-label={`Edit task for ${blk.subject}`}
                              className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Time-block controls & row actions */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-13 sm:pl-0">
                      <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white">
                        <button
                          type="button"
                          onClick={() => handleAdjustDuration(blk.id, -5)}
                          aria-label={`Decrease ${blk.subject} duration by 5 minutes`}
                          className="min-w-[34px] min-h-[36px] flex items-center justify-center text-slate-600 hover:bg-slate-50 rounded-l-lg"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 text-xs font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {blk.durationMinutes}m{blk.breakMinutes > 0 ? `+${blk.breakMinutes}m` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustDuration(blk.id, 5)}
                          aria-label={`Increase ${blk.subject} duration by 5 minutes`}
                          className="min-w-[34px] min-h-[36px] flex items-center justify-center text-slate-600 hover:bg-slate-50 rounded-r-lg"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={fullIdx <= 0}
                        onClick={() => handleMoveBlock(fullIdx, -1)}
                        aria-label={`Move ${blk.subject} earlier`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 text-slate-700"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={fullIdx === blocks.length - 1}
                        onClick={() => handleMoveBlock(fullIdx, 1)}
                        aria-label={`Move ${blk.subject} later`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 text-slate-700"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      {onStartFocusBlock && !blk.completed && (
                        <button
                          type="button"
                          onClick={() => onStartFocusBlock(blk)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Focus</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(blk.id)}
                        aria-label={`Remove ${blk.subject} block`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {blocks.length > 0 && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                Checked blocks update your Focus Camera plan and live Parent Portal schedule automatically.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCheckAll}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-teal-600" />
                  <span>Check All</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearCheckmarks}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Checkmarks</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
