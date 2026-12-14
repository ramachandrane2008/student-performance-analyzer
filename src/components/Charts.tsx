import React, { useState } from 'react';
import { PASS_MARK, UciStudentRecord } from '../lib/uciData';

interface HistogramProps {
  records: UciStudentRecord[];
}

export const GradeHistogramChart: React.FC<HistogramProps> = ({ records }) => {
  const [hoverBin, setHoverBin] = useState<number | null>(null);

  const bins = Array.from({ length: 21 }, (_, score) => {
    const passCount = records.filter((r) => r.G3 === score && r.G3 >= PASS_MARK).length;
    const failCount = records.filter((r) => r.G3 === score && r.G3 < PASS_MARK).length;
    return { score, passCount, failCount, total: passCount + failCount };
  });

  const maxCount = Math.max(5, ...bins.map((b) => b.total));
  const w = 560;
  const h = 240;
  const padL = 36;
  const padR = 16;
  const padT = 24;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const barW = plotW / 21;

  const passX = padL + PASS_MARK * barW;
  const activeBinData = hoverBin !== null ? bins[hoverBin] : null;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="text-sm font-semibold text-slate-900 tracking-tight">
            Distribution of Final Grades (G3, 0–20)
          </div>
          <div className="text-xs text-slate-500">
            Hover over bars to inspect student distribution and pass thresholds.
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 inline-block" />
            Pass (≥{PASS_MARK})
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-600 inline-block" />
            Fail (&lt;{PASS_MARK})
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto overflow-visible select-none"
          onMouseLeave={() => setHoverBin(null)}
        >
          <defs>
            <linearGradient id="histPassGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0d9488" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0f766e" stopOpacity="0.8" />
            </linearGradient>
            <linearGradient id="histFailGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#dc2626" stopOpacity="0.8" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            const tickVal = Math.round(maxCount * t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-700/60"
                  strokeWidth={1}
                  strokeDasharray={t > 0 && t < 1 ? '3 3' : undefined}
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {bins.map((b, i) => {
            const x = padL + i * barW + 2;
            const bw = Math.max(4, barW - 4);
            const barH = (b.total / maxCount) * plotH;
            const y = padT + plotH - barH;
            const isPass = b.score >= PASS_MARK;
            const isHovered = hoverBin === b.score;

            return (
              <g
                key={b.score}
                onMouseEnter={() => setHoverBin(b.score)}
                className="cursor-pointer transition-opacity duration-150"
              >
                <rect
                  x={padL + i * barW}
                  y={padT}
                  width={barW}
                  height={plotH}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={bw}
                  height={barH}
                  rx={3}
                  fill={isPass ? 'url(#histPassGrad)' : 'url(#histFailGrad)'}
                  opacity={hoverBin === null || isHovered ? 1 : 0.38}
                  stroke={isHovered ? (isPass ? '#042f2e' : '#881337') : 'none'}
                  strokeWidth={isHovered ? 1.5 : 0}
                  className="transition-all duration-150"
                />
                {b.score % 2 === 0 && (
                  <text
                    x={x + bw / 2}
                    y={h - 14}
                    textAnchor="middle"
                    className={`text-[10px] font-mono tabular-nums transition-colors ${
                      isHovered
                        ? 'fill-slate-900 dark:fill-slate-100 font-bold'
                        : 'fill-slate-400 dark:fill-slate-500'
                    }`}
                  >
                    {b.score}
                  </text>
                )}
              </g>
            );
          })}

          <line
            x1={passX}
            y1={padT}
            x2={passX}
            y2={padT + plotH}
            className="stroke-slate-900 dark:stroke-slate-200"
            strokeDasharray="4 3"
            strokeWidth={1.5}
          />
          <text
            x={passX + 6}
            y={padT + 12}
            className="fill-slate-800 dark:fill-slate-200 text-[10px] font-semibold tracking-wide"
          >
            Passing Bar (≥{PASS_MARK})
          </text>
        </svg>

        {/* Rich Interactive Floating Tooltip */}
        {activeBinData && (
          <div className="pointer-events-none absolute z-20 -top-2 left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-auto sm:right-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 shadow-lg shadow-slate-900/5 rounded-xl p-3 min-w-[210px] text-xs transition-all duration-150">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                Score {activeBinData.score} / 20
              </span>
              <span
                className={`font-medium text-[11px] px-1.5 py-0.5 rounded ${
                  activeBinData.score >= PASS_MARK
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                {activeBinData.score >= PASS_MARK ? 'Passing Tier' : 'Needs Intervention'}
              </span>
            </div>
            <div className="space-y-1 pt-1.5">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Student Count:</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-200 tabular-nums">
                  {activeBinData.total} {activeBinData.total === 1 ? 'student' : 'students'}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Cohort Share:</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-200 tabular-nums">
                  {((activeBinData.total / Math.max(1, records.length)) * 100).toFixed(1)}%
                </span>
              </div>
              {activeBinData.score === 0 && (
                <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 rounded p-1 mt-1">
                  Note: Grade 0 often reflects skipped/absent exams rather than verified zero capability.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface PeriodTrendProps {
  g1: number;
  g2: number;
  g3: number;
}

export const PeriodTrendChart: React.FC<PeriodTrendProps> = ({ g1, g2, g3 }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = [
    { label: 'G1 (Period 1)', shortLabel: 'G1', value: g1, desc: 'First-quarter baseline assessment' },
    { label: 'G2 (Period 2)', shortLabel: 'G2', value: g2, desc: 'Mid-term evaluation' },
    { label: 'G3 (Final)', shortLabel: 'G3', value: g3, desc: 'Final comprehensive exam' },
  ];

  const w = 480;
  const h = 240;
  const padL = 42;
  const padR = 36;
  const padT = 28;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const minV = 0;
  const maxV = 20;

  const coords = points.map((p, idx) => ({
    ...p,
    x: padL + (idx / 2) * plotW,
    y: padT + plotH * (1 - (p.value - minV) / (maxV - minV)),
  }));

  const pathD = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaD = `${pathD} L ${coords[coords.length - 1].x} ${padT + plotH} L ${coords[0].x} ${padT + plotH} Z`;

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="text-sm font-semibold text-slate-900 tracking-tight">
            Average Grade Progression (G1 → G2 → G3)
          </div>
          <div className="text-xs text-slate-500">
            Trajectory across academic milestones. Hover on checkpoints for details.
          </div>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto overflow-visible select-none"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 5, 10, 15, 20].map((v) => {
            const y = padT + plotH * (1 - v / 20);
            return (
              <g key={v}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  className={
                    v === PASS_MARK
                      ? 'stroke-slate-400 dark:stroke-slate-500'
                      : 'stroke-slate-200 dark:stroke-slate-700/60'
                  }
                  strokeDasharray={v === PASS_MARK ? '4 3' : undefined}
                  strokeWidth={v === PASS_MARK ? 1.4 : 1}
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  className={`text-[10px] font-mono tabular-nums ${
                    v === PASS_MARK
                      ? 'fill-slate-700 dark:fill-slate-300 font-semibold'
                      : 'fill-slate-400 dark:fill-slate-500'
                  }`}
                >
                  {v}
                </text>
              </g>
            );
          })}

          <path d={areaD} fill="url(#trendAreaGrad)" />

          <path
            d={pathD}
            fill="none"
            stroke="#6366f1"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {coords.map((c, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={c.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                className="cursor-pointer"
              >
                <circle cx={c.x} cy={c.y} r={18} fill="transparent" />
                {isHovered && (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={9}
                    fill="#6366f1"
                    opacity={0.25}
                    className="animate-pulse"
                  />
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHovered ? 7 : 5.5}
                  fill="#6366f1"
                  stroke="#ffffff"
                  strokeWidth={2.5}
                  className="transition-all duration-150"
                />
                <text
                  x={c.x}
                  y={c.y - 12}
                  textAnchor="middle"
                  className="fill-slate-900 dark:fill-slate-100 text-xs font-mono font-bold tabular-nums"
                >
                  {c.value.toFixed(2)}
                </text>
                <text
                  x={c.x}
                  y={h - 14}
                  textAnchor="middle"
                  className={`text-[11px] transition-colors ${
                    isHovered
                      ? 'fill-indigo-600 dark:fill-indigo-400 font-bold'
                      : 'fill-slate-600 dark:fill-slate-300 font-medium'
                  }`}
                >
                  {c.label}
                </text>
              </g>
            );
          })}
        </svg>

        {activePoint && (
          <div className="pointer-events-none absolute z-20 top-0 right-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 shadow-lg shadow-slate-900/5 rounded-xl p-3 min-w-[210px] text-xs transition-all duration-150">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activePoint.label}
              </span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {activePoint.value.toFixed(2)} / 20
              </span>
            </div>
            <div className="space-y-1 pt-1.5 text-slate-600 dark:text-slate-400">
              <div className="text-[11px]">{activePoint.desc}</div>
              <div className="flex justify-between pt-1">
                <span>Pass Threshold Delta:</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    activePoint.value >= PASS_MARK ? 'text-teal-600' : 'text-rose-600'
                  }`}
                >
                  {activePoint.value >= PASS_MARK ? '+' : ''}
                  {(activePoint.value - PASS_MARK).toFixed(2)} pts
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface SimpleBarDatum {
  label: string;
  value: number;
  sublabel?: string;
  secondaryValue?: number;
  tertiaryValue?: number;
}

interface VerticalBarChartProps {
  title: string;
  data: SimpleBarDatum[];
  maxY: number;
  unit?: string;
  color?: string;
  secondaryLabel?: string;
  primaryLabel?: string;
  tertiaryLabel?: string;
}

export const VerticalBarChart: React.FC<VerticalBarChartProps> = ({
  title,
  data,
  maxY,
  unit = '',
  color = '#1d4ed8',
  primaryLabel,
  secondaryLabel,
  tertiaryLabel,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 540;
  const h = 230;
  const padL = 40;
  const padR = 16;
  const padT = 26;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const groupW = plotW / Math.max(1, data.length);
  const hasSecondary = data.some((d) => d.secondaryValue !== undefined);
  const hasTertiary = data.some((d) => d.tertiaryValue !== undefined);
  const seriesCount = 1 + (hasSecondary ? 1 : 0) + (hasTertiary ? 1 : 0);

  const activeDatum = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-sm font-semibold text-slate-900 tracking-tight">{title}</div>
        {hasSecondary && (
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
              {primaryLabel || 'Current'}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block" />
              {secondaryLabel || 'Projected'}
            </span>
            {hasTertiary && (
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                {tertiaryLabel || 'Target'}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto overflow-visible select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-700/60"
                  strokeWidth={1}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {Math.round(maxY * t)}
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const gx = padL + i * groupW;
            const innerPad = Math.min(12, groupW * 0.16);
            const availW = Math.max(10, groupW - innerPad * 2);
            const bw = Math.max(6, availW / seriesCount - (seriesCount > 1 ? 3 : 0));
            const isHovered = hoverIdx === i;

            const bars: Array<{ val: number; fill: string; label?: string }> = [
              { val: d.value, fill: hasSecondary ? '#94a3b8' : color, label: primaryLabel || 'Current' },
            ];
            if (d.secondaryValue !== undefined) {
              bars.push({ val: d.secondaryValue, fill: '#5b5bd6', label: secondaryLabel || 'Projected' });
            }
            if (d.tertiaryValue !== undefined) {
              bars.push({ val: d.tertiaryValue, fill: '#0d9488', label: tertiaryLabel || 'Target' });
            }

            return (
              <g
                key={d.label}
                onMouseEnter={() => setHoverIdx(i)}
                className="cursor-pointer"
              >
                {/* Full column hit target */}
                <rect
                  x={gx}
                  y={padT}
                  width={groupW}
                  height={plotH}
                  fill="transparent"
                />

                {bars.map((b, bIdx) => {
                  const bx = gx + innerPad + bIdx * (bw + 3);
                  const bh = Math.max(0, (Math.min(maxY, b.val) / maxY) * plotH);
                  const by = padT + plotH - bh;
                  return (
                    <rect
                      key={bIdx}
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      rx={2.5}
                      fill={b.fill}
                      opacity={hoverIdx === null || isHovered ? 0.95 : 0.42}
                      className="transition-opacity duration-150"
                    />
                  );
                })}

                {!hasSecondary && (
                  <text
                    x={gx + groupW / 2}
                    y={Math.max(12, padT + plotH - (Math.min(maxY, d.value) / maxY) * plotH - 5)}
                    textAnchor="middle"
                    className={`text-[10px] font-mono tabular-nums transition-colors ${
                      isHovered
                        ? 'fill-slate-900 dark:fill-slate-100 font-bold'
                        : 'fill-slate-700 dark:fill-slate-300'
                    }`}
                  >
                    {d.value}
                    {unit}
                  </text>
                )}

                <text
                  x={gx + groupW / 2}
                  y={h - 20}
                  textAnchor="middle"
                  className={`text-[10px] transition-colors ${
                    isHovered
                      ? 'fill-blue-700 dark:fill-blue-400 font-bold'
                      : 'fill-slate-700 dark:fill-slate-200 font-medium'
                  }`}
                >
                  {d.label.length > 13 ? `${d.label.slice(0, 12)}…` : d.label}
                </text>
                {d.sublabel && (
                  <text
                    x={gx + groupW / 2}
                    y={h - 8}
                    textAnchor="middle"
                    className="fill-slate-400 text-[9px] font-mono tabular-nums"
                  >
                    {d.sublabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {activeDatum && (
          <div className="pointer-events-none absolute z-20 top-0 right-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 shadow-lg shadow-slate-900/5 rounded-xl p-3 min-w-[200px] text-xs transition-all duration-150">
            <div className="font-semibold text-slate-900 dark:text-slate-100 pb-1 border-b border-slate-100 dark:border-slate-800">
              {activeDatum.label} {activeDatum.sublabel ? `(${activeDatum.sublabel})` : ''}
            </div>
            <div className="pt-1.5 space-y-1">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{primaryLabel || 'Value'}:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {activeDatum.value}
                  {unit}
                </span>
              </div>
              {activeDatum.secondaryValue !== undefined && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>{secondaryLabel || 'Projected'}:</span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {activeDatum.secondaryValue}
                    {unit}
                  </span>
                </div>
              )}
              {activeDatum.tertiaryValue !== undefined && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>{tertiaryLabel || 'Target'}:</span>
                  <span className="font-mono font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                    {activeDatum.tertiaryValue}
                    {unit}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface HorizontalBarDatum {
  label: string;
  value: number;
}

interface HorizontalBarChartProps {
  title: string;
  data: HorizontalBarDatum[];
  symmetric?: boolean;
  unit?: string;
}

export const HorizontalBarChart: React.FC<HorizontalBarChartProps> = ({
  title,
  data,
  symmetric = false,
  unit = '',
}) => {
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  const maxAbs = symmetric
    ? Math.max(0.2, ...data.map((d) => Math.abs(d.value)))
    : Math.max(1, ...data.map((d) => d.value));

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="text-sm font-semibold text-slate-900 tracking-tight">{title}</div>
        <div className="text-xs text-slate-400">Hover rows to highlight driver strength</div>
      </div>
      <div className="space-y-1.5">
        {data.map((d) => {
          const pct = Math.min(100, (Math.abs(d.value) / maxAbs) * 100);
          const isNeg = d.value < 0;
          const isHovered = hoveredRow === d.label;
          return (
            <div
              key={d.label}
              onMouseEnter={() => setHoveredRow(d.label)}
              onMouseLeave={() => setHoveredRow(null)}
              className={`grid grid-cols-12 items-center gap-3 text-xs p-1.5 rounded-lg transition-colors cursor-pointer ${
                isHovered
                  ? 'bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div
                className={`col-span-4 sm:col-span-3 truncate transition-colors ${
                  isHovered ? 'font-semibold text-blue-900 dark:text-blue-200' : 'text-slate-700 dark:text-slate-300'
                }`}
                title={d.label}
              >
                {d.label}
              </div>
              <div className="col-span-6 sm:col-span-7">
                {symmetric ? (
                  <div className="h-5 bg-slate-100 dark:bg-slate-800 rounded relative flex items-center">
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300 dark:bg-slate-600" />
                    <div
                      className={`h-3.5 rounded-xs absolute transition-all duration-200 ${
                        isNeg ? 'bg-rose-600' : 'bg-teal-600'
                      } ${isHovered ? 'opacity-100 ring-1 ring-offset-1 ring-slate-400' : 'opacity-85'}`}
                      style={{
                        width: `${pct / 2}%`,
                        left: isNeg ? `${50 - pct / 2}%` : '50%',
                      }}
                    />
                  </div>
                ) : (
                  <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                    <div
                      className={`h-full bg-blue-700 rounded-xs transition-all duration-200 ${
                        isHovered ? 'opacity-100' : 'opacity-85'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
              <div
                className={`col-span-2 text-right font-mono tabular-nums transition-colors ${
                  isHovered ? 'font-bold text-blue-900 dark:text-blue-200' : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                {d.value > 0 && symmetric ? `+${d.value}` : d.value}
                {unit}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
