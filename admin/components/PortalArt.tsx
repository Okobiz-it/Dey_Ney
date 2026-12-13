'use client';

import React, { useId, useState } from 'react';

export function PortalLogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true" className={className}>
      <rect width="44" height="44" rx="4" fill="#135D4F" />
      <path d="M22 6L38 22L22 38L6 22L22 6Z" stroke="#D99A4A" strokeOpacity="0.45" strokeWidth="1.4" />
      <path
        d="M15.5 15.5H28.5M25.5 15.5V28.5M25.5 18.5C21.2 19.8 18.2 21.8 17.5 23.6C19.8 25.5 22.8 26.8 25.5 27.6"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="15.5" cy="27.5" r="2.2" fill="#D99A4A" />
    </svg>
  );
}

export function PortalAuthArtwork({ variant = 'vendor' }: { variant?: 'vendor' | 'admin' }) {
  return (
    <svg viewBox="0 0 400 280" fill="none" aria-hidden="true" className="block h-auto w-full max-w-[360px]">
      <circle cx="200" cy="140" r="120" fill="#FFFFFF" fillOpacity="0.06" />
      <path d="M200 20L320 140L200 260L80 140L200 20Z" stroke="#D99A4A" strokeOpacity="0.3" strokeWidth="1.5" />

      <rect x="52" y="54" width="296" height="172" rx="4" fill="#FFFFFF" />
      <rect x="52" y="54" width="296" height="36" rx="4" fill="#F7F6F1" />
      <circle cx="76" cy="72" r="5" fill="#135D4F" />
      <circle cx="92" cy="72" r="5" fill="#D99A4A" />
      <rect x="242" y="65" width="84" height="14" rx="4" fill={variant === 'admin' ? '#18231F' : '#135D4F'} />

      <rect x="74" y="156" width="22" height="44" rx="4" fill="#E5EFEA" />
      <rect x="106" y="138" width="22" height="62" rx="4" fill="#247C6B" />
      <rect x="138" y="122" width="22" height="78" rx="4" fill="#135D4F" />
      <rect x="170" y="144" width="22" height="56" rx="4" fill="#D99A4A" />
      <rect x="202" y="114" width="22" height="86" rx="4" fill="#135D4F" />

      <rect x="242" y="114" width="84" height="40" rx="4" fill="#F7F6F1" />
      <circle cx="260" cy="134" r="8" fill="#1F7A54" />
      <path d="M256.5 134L259 136.5L263.5 131.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="275" y="128" width="40" height="6" rx="3" fill="#18231F" />
      <rect x="275" y="139" width="28" height="5" rx="2.5" fill="#586560" fillOpacity="0.6" />

      <rect x="242" y="164" width="84" height="36" rx="4" fill="#FDF5E8" />
      <rect x="254" y="175" width="54" height="6" rx="3" fill="#B45309" />
      <rect x="254" y="186" width="38" height="5" rx="2.5" fill="#D99A4A" />
    </svg>
  );
}

export function DonutStatusChart({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const activeSeg = activeIdx !== null ? segments[activeIdx] : null;
  const centerValue = activeSeg ? activeSeg.value : total;
  const centerLabel = activeSeg
    ? `${total > 0 ? Math.round((activeSeg.value / total) * 100) : 0}%`
    : 'Total';

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
      <div className="relative h-40 w-40 shrink-0">
        <svg
          viewBox="0 0 120 120"
          className="block h-full w-full -rotate-90"
          role="img"
          aria-label="Catalog breakdown chart"
        >
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#EEF2F6" strokeWidth="14" />
          {total > 0 &&
            segments.map((seg, idx) => {
              const fraction = seg.value / total;
              const dash = Math.max(0, fraction * circumference - (segments.filter((s) => s.value > 0).length > 1 ? 2.5 : 0));
              const offset = -cumulative * circumference;
              cumulative += fraction;
              if (seg.value === 0) return null;
              const isFocused = activeIdx === idx;
              return (
                <circle
                  key={seg.label}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isFocused ? 17 : 14}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                  className="cursor-pointer transition-all duration-200"
                  style={{ opacity: activeIdx === null || isFocused ? 1 : 0.4 }}
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-extrabold tabular-nums text-ink-primary">{centerValue}</span>
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
            {centerLabel}
          </span>
        </div>
      </div>

      <ul className="w-full flex-1 space-y-2.5 text-xs">
        {segments.map((seg, idx) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          const isFocused = activeIdx === idx;
          return (
            <li
              key={seg.label}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              className={`cursor-pointer rounded-xl border px-3 py-2 transition-colors ${
                isFocused
                  ? 'border-brand-primary/40 bg-background'
                  : 'border-transparent bg-background/60 hover:bg-background'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-semibold text-ink-primary">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  {seg.label}
                </span>
                <span className="flex items-center gap-2 tabular-nums">
                  <span className="font-extrabold text-ink-primary">{seg.value}</span>
                  <span className="w-9 text-right text-[11px] font-medium text-ink-secondary">
                    {pct}%
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function MiniSparkline({
  values,
  color = '#135D4F',
}: {
  values: number[];
  color?: string;
}) {
  const gradId = useId();
  const safeValues = values.length >= 2 ? values : [0, 0, 0, 0];
  const max = Math.max(1, ...safeValues);
  const w = 96;
  const h = 32;
  const pad = 3;

  const pts = safeValues.map((v, idx) => {
    const x = pad + (idx / (safeValues.length - 1)) * (w - pad * 2);
    const y = pad + (1 - v / max) * (h - pad * 2);
    return [x, y] as const;
  });

  const lineD = pts
    .map(([x, y], i) => {
      if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = pts[i - 1];
      const cx = (px + x) / 2;
      return `C ${cx.toFixed(1)} ${py.toFixed(1)}, ${cx.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const areaD = `${lineD} L ${pts[pts.length - 1][0].toFixed(1)} ${h} L ${pts[0][0].toFixed(1)} ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block h-8 w-24 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={lineD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  views: number;
  impressions: number;
  clicks: number;
  inquiries: number;
}

type TrendSeriesKey = 'views' | 'impressions' | 'clicks' | 'inquiries';

const SERIES_META: Record<
  TrendSeriesKey,
  { label: string; color: string; pillBg: string; pillText: string }
> = {
  views: {
    label: 'Product Views',
    color: '#135D4F',
    pillBg: 'bg-emerald-50 border-emerald-200',
    pillText: 'text-[#135D4F]',
  },
  impressions: {
    label: 'Impressions',
    color: '#1D6AC9',
    pillBg: 'bg-sky-50 border-sky-200',
    pillText: 'text-[#1D6AC9]',
  },
  clicks: {
    label: 'Rec Clicks',
    color: '#F3921F',
    pillBg: 'bg-amber-50 border-amber-200',
    pillText: 'text-amber-800',
  },
  inquiries: {
    label: 'Inquiries',
    color: '#7C3AED',
    pillBg: 'bg-violet-50 border-violet-200',
    pillText: 'text-violet-700',
  },
};

export function ActivityAreaChart({
  data,
  defaultSeries = 'views',
  heightClass = 'h-60',
  showSeriesControls = true,
}: {
  data: DailyTrendPoint[];
  defaultSeries?: TrendSeriesKey;
  heightClass?: string;
  showSeriesControls?: boolean;
}) {
  const gradId = useId();
  const [series, setSeries] = useState<TrendSeriesKey>(defaultSeries);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points =
    data.length > 0
      ? data
      : Array.from({ length: 7 }, (_, i) => ({
          date: `day-${i}`,
          label: `D-${7 - i}`,
          views: 0,
          impressions: 0,
          clicks: 0,
          inquiries: 0,
        }));

  const meta = SERIES_META[series];
  const values = points.map((p) => p[series] || 0);
  const totalInWindow = values.reduce((a, b) => a + b, 0);
  const maxRaw = Math.max(4, ...values);
  const niceMax = Math.ceil(maxRaw / 4) * 4;

  const chartW = 680;
  const chartH = 220;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const coords = points.map((p, idx) => {
    const x =
      points.length > 1
        ? padL + (idx / (points.length - 1)) * plotW
        : padL + plotW / 2;
    const y = padT + (1 - (p[series] || 0) / niceMax) * plotH;
    return { x, y, point: p, val: p[series] || 0 };
  });

  const lineD = coords
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      const prev = coords[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const areaD =
    coords.length > 0
      ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const active = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const labelStride =
    points.length > 45 ? 10 : points.length > 20 ? 4 : points.length > 10 ? 2 : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {showSeriesControls ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(SERIES_META) as TrendSeriesKey[]).map((key) => {
              const item = SERIES_META[key];
              const isSelected = series === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSeries(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-all ${
                    isSelected
                      ? `${item.pillBg} ${item.pillText} shadow-sm`
                      : 'border-border bg-background text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
            {meta.label}
          </span>
        )}

        <div className="flex items-center gap-2 rounded-full bg-background px-3 py-1 text-[11px] font-semibold text-ink-secondary tabular-nums">
          {active ? (
            <>
              <span className="font-bold text-ink-primary">{active.point.label}:</span>
              <span style={{ color: meta.color }} className="font-extrabold">
                {active.val} {meta.label.toLowerCase()}
              </span>
            </>
          ) : (
            <>
              <span>{points.length}d Total:</span>
              <span style={{ color: meta.color }} className="font-extrabold">
                {totalInWindow}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className={`block ${heightClass} w-full overflow-visible`}
          role="img"
          aria-label={`${points.length}-day ${meta.label} trend chart`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={meta.color} stopOpacity="0.26" />
              <stop offset="100%" stopColor={meta.color} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines */}
          {ticks.map((t) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke="#E5EAEF"
                  strokeDasharray={t === 0 ? undefined : '4 4'}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#7A8798] text-[10px] font-medium"
                >
                  {Math.round(niceMax * t)}
                </text>
              </g>
            );
          })}

          {/* Area & Smooth Curve */}
          <path d={areaD} fill={`url(#${gradId})`} />
          <path
            d={lineD}
            fill="none"
            stroke={meta.color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Hover Vertical Guide */}
          {active && (
            <line
              x1={active.x}
              y1={padT}
              x2={active.x}
              y2={padT + plotH}
              stroke={meta.color}
              strokeOpacity="0.35"
              strokeDasharray="3 3"
            />
          )}

          {/* Data Points & Invisible Hover Hit Columns */}
          {coords.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            const colW = plotW / Math.max(1, coords.length);
            return (
              <g
                key={pt.point.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={pt.x - colW / 2}
                  y={padT}
                  width={colW}
                  height={plotH + padB}
                  fill="transparent"
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : pt.val > 0 ? 3.5 : 2.2}
                  fill="#FFFFFF"
                  stroke={meta.color}
                  strokeWidth={isHovered ? 3 : 2}
                  className="transition-all duration-150"
                />
                {(idx % labelStride === 0 || idx === coords.length - 1 || isHovered) && (
                  <text
                    x={pt.x}
                    y={padT + plotH + 20}
                    textAnchor="middle"
                    className={`text-[10px] font-semibold ${
                      isHovered ? 'fill-[#0F172A]' : 'fill-[#7A8798]'
                    }`}
                  >
                    {pt.point.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
