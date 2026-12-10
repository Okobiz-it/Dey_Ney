'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowDown,
  BarChart3,
  Eye,
  Flame,
  MessageSquare,
  MousePointerClick,
  Package,
  Percent,
  TrendingUp,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import {
  ActivityAreaChart,
  DailyTrendPoint,
  DonutStatusChart,
  MiniSparkline,
} from '@/components/PortalArt';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';

interface CategoryPerf {
  categoryId: string;
  name: string;
  views: number;
  recClicks: number;
  inquiries: number;
}

function CategoryGroupedBarChart({ data }: { data: CategoryPerf[] }) {
  const uid = useId();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const items = data.slice(0, 6);

  if (items.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border bg-background text-xs text-ink-secondary">
        No category engagement metrics recorded yet.
      </div>
    );
  }

  const maxVal = Math.max(
    4,
    ...items.map((c) => Math.max(c.views || 0, c.recClicks || 0, c.inquiries || 0))
  );
  const niceMax = Math.ceil(maxVal / 4) * 4;
  const chartW = 640;
  const chartH = 248;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 50;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const groupW = plotW / items.length;
  const barW = Math.min(20, Math.max(10, (groupW - 24) / 3));

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const hovered = hoveredIdx !== null ? items[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <svg
        viewBox={`0 0 ${chartW} ${chartH}`}
        className="block h-64 w-full overflow-visible"
        role="img"
        aria-label="Category engagement comparison bar chart"
      >
        <defs>
          <linearGradient id={`${uid}-v`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E7564" />
            <stop offset="100%" stopColor="#135D4F" />
          </linearGradient>
          <linearGradient id={`${uid}-c`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#1D6AC9" />
          </linearGradient>
          <linearGradient id={`${uid}-i`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#F3921F" />
          </linearGradient>
        </defs>

        {ticks.map((t) => {
          const y = padTop + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartW - padRight}
                y2={y}
                stroke="#E5EAEF"
                strokeDasharray={t === 0 ? undefined : '4 4'}
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#7A8798] text-[10px] font-medium"
              >
                {Math.round(niceMax * t)}
              </text>
            </g>
          );
        })}

        {items.map((c, idx) => {
          const cx = padLeft + groupW * idx + groupW / 2;
          const vH = ((c.views || 0) / niceMax) * plotH;
          const rH = ((c.recClicks || 0) / niceMax) * plotH;
          const iH = ((c.inquiries || 0) / niceMax) * plotH;
          const isHovered = hoveredIdx === idx;
          const safeName = c.name || 'Uncategorized';
          const shortName = safeName.length > 14 ? `${safeName.slice(0, 13)}…` : safeName;

          return (
            <g
              key={c.categoryId}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={padLeft + groupW * idx + 4}
                y={padTop - 4}
                width={groupW - 8}
                height={plotH + 8}
                rx={10}
                fill={isHovered ? '#F1F5F9' : 'transparent'}
                className="transition-colors duration-150"
              />

              {/* Views */}
              <rect
                x={cx - barW * 1.5 - 3}
                y={padTop + plotH - Math.max(3, vH)}
                width={barW}
                height={Math.max(3, vH)}
                rx={5}
                fill={`url(#${uid}-v)`}
                opacity={hoveredIdx === null || isHovered ? 1 : 0.45}
              />
              {/* Rec Clicks */}
              <rect
                x={cx - barW * 0.5}
                y={padTop + plotH - Math.max(3, rH)}
                width={barW}
                height={Math.max(3, rH)}
                rx={5}
                fill={`url(#${uid}-c)`}
                opacity={hoveredIdx === null || isHovered ? 1 : 0.45}
              />
              {/* Inquiries */}
              <rect
                x={cx + barW * 0.5 + 3}
                y={padTop + plotH - Math.max(3, iH)}
                width={barW}
                height={Math.max(3, iH)}
                rx={5}
                fill={`url(#${uid}-i)`}
                opacity={hoveredIdx === null || isHovered ? 1 : 0.45}
              />

              <text
                x={cx}
                y={padTop + plotH + 20}
                textAnchor="middle"
                className={`text-[10.5px] font-semibold ${
                  isHovered ? 'fill-[#0F172A]' : 'fill-[#5B6778]'
                }`}
              >
                {shortName}
              </text>
              <text
                x={cx}
                y={padTop + plotH + 35}
                textAnchor="middle"
                className="fill-[#8E9AA9] text-[9.5px] font-medium"
              >
                {c.views}v · {c.recClicks}c · {c.inquiries}i
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/80 px-4 py-2.5 text-xs">
        {hovered ? (
          <>
            <span className="font-bold text-ink-primary">{hovered.name || 'Uncategorized'}</span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="font-bold text-[#135D4F]">{hovered.views} Views</span>
              <span className="font-bold text-[#1D6AC9]">{hovered.recClicks} Rec Clicks</span>
              <span className="font-bold text-amber-700">{hovered.inquiries} Inquiries</span>
            </div>
          </>
        ) : (
          <span className="text-[11px] text-ink-secondary">
            Hover over any category column to inspect exact views, recommendation clicks, and inquiries.
          </span>
        )}
      </div>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const adminQuery = useQuery({
    queryKey: ['admin-analytics-overview'],
    queryFn: () => portalFetch<any>('/analytics/admin').then((r) => r.data),
  });

  const recQuery = useQuery({
    queryKey: ['admin-rec-analytics'],
    queryFn: () => portalFetch<any>('/recommendations/analytics').then((r) => r.data),
  });

  const stats = adminQuery.data?.stats;
  const trend = (adminQuery.data?.dailyTrend || []) as DailyTrendPoint[];
  const rec = recQuery.data;

  const impressions30d = rec?.impressions ?? 0;
  const clicks30d = rec?.clicks ?? 0;
  const views30d = rec?.productViews ?? 0;
  const inquiries30d = rec?.inquiries ?? 0;
  const ctrPercent = rec?.ctrPercent ?? 0;
  const inquiryRate = views30d > 0 ? ((inquiries30d / views30d) * 100).toFixed(1) : '0.0';

  const officialCount = stats?.officialProductsCount ?? 0;
  const communityCount = stats?.communityProductsCount ?? 0;
  const totalOwned = Math.max(1, officialCount + communityCount);
  const officialPct = Math.round((officialCount / totalOwned) * 100);

  const kpis = [
    {
      label: 'Rec Impressions',
      value: impressions30d,
      sub: 'Homepage & widget reach',
      icon: TrendingUp,
      accent: 'from-[#135D4F] to-[#248A76]',
      iconBg: 'bg-emerald-50 text-[#135D4F]',
      sparkColor: '#135D4F',
      spark: trend.map((d) => d.impressions),
    },
    {
      label: 'Rec Clicks',
      value: clicks30d,
      sub: 'Recommended item taps',
      icon: MousePointerClick,
      accent: 'from-[#1D6AC9] to-[#3B82F6]',
      iconBg: 'bg-sky-50 text-[#1D6AC9]',
      sparkColor: '#1D6AC9',
      spark: trend.map((d) => d.clicks),
    },
    {
      label: 'Recommendation CTR',
      value: `${ctrPercent}%`,
      sub: 'Clicks per impression',
      icon: Percent,
      accent: 'from-[#F3921F] to-[#FBBF24]',
      iconBg: 'bg-amber-50 text-amber-700',
      sparkColor: '#F3921F',
      spark: trend.map((d) => (d.impressions > 0 ? Math.round((d.clicks / d.impressions) * 100) : 0)),
    },
    {
      label: 'Product Views',
      value: views30d,
      sub: 'Detail page visits (30d)',
      icon: Eye,
      accent: 'from-[#0F766E] to-[#14B8A6]',
      iconBg: 'bg-teal-50 text-teal-700',
      sparkColor: '#0F766E',
      spark: trend.map((d) => d.views),
    },
    {
      label: 'Buyer Inquiries',
      value: inquiries30d,
      sub: `${inquiryRate}% view-to-inquiry`,
      icon: MessageSquare,
      accent: 'from-[#7C3AED] to-[#A78BFA]',
      iconBg: 'bg-violet-50 text-violet-700',
      sparkColor: '#7C3AED',
      spark: trend.map((d) => d.inquiries),
    },
  ];

  const categoryPerf = (rec?.categoryPerformance || []) as CategoryPerf[];
  const topProducts = (adminQuery.data?.topProducts || []) as any[];
  const topRecommended = (rec?.topRecommendedProducts || []) as {
    productId: string;
    clicks: number;
    title?: string;
    slug?: string;
  }[];
  const maxProductViews = Math.max(1, ...topProducts.map((p) => p.viewCount || 0));
  const maxRecClicks = Math.max(1, ...topRecommended.map((r) => r.clicks || 0));

  const funnelSteps = [
    {
      label: 'Recommendation Impressions',
      value: impressions30d,
      colorFrom: '#0F4D41',
      colorTo: '#135D4F',
      pctOfPrev: '100% entry',
    },
    {
      label: 'Product Detail Views',
      value: views30d,
      colorFrom: '#166556',
      colorTo: '#218371',
      pctOfPrev:
        impressions30d > 0 ? `${((views30d / impressions30d) * 100).toFixed(1)}% of impressions` : '0% of impressions',
    },
    {
      label: 'Recommendation Clicks',
      value: clicks30d,
      colorFrom: '#1D6AC9',
      colorTo: '#3B82F6',
      pctOfPrev: `${ctrPercent}% CTR`,
    },
    {
      label: 'Buyer Inquiries',
      value: inquiries30d,
      colorFrom: '#D97706',
      colorTo: '#F3921F',
      pctOfPrev: `${inquiryRate}% of views`,
    },
  ];
  const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.value));

  const otherProducts = Math.max(
    0,
    (stats?.totalProducts ?? 0) -
      (stats?.publishedProducts ?? 0) -
      (stats?.pendingApprovals ?? 0) -
      (stats?.rejectedProducts ?? 0)
  );

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-6">
        {/* Executive Analytics Header */}
        <section className="hero-mesh relative overflow-hidden rounded-2xl p-6 text-white shadow-lg sm:p-7">
          <div className="hero-dots pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-emerald-100 backdrop-blur-sm">
                  <Activity className="h-3.5 w-3.5 text-emerald-300" />
                  30-Day Telemetry Window
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-amber-200">
                  <TrendingUp className="h-3.5 w-3.5" />
                  {ctrPercent}% Recommendation CTR
                </span>
              </div>
              <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                <BarChart3 className="h-7 w-7 text-amber-300" />
                Marketplace Analytics &amp; Intelligence
              </h1>
              <p className="max-w-2xl text-xs text-emerald-100/80 sm:text-sm">
                Deep performance breakdown across discovery trends, category demand, conversion funnel drop-off, and top-performing catalog items.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-black/20 px-4 py-3 text-xs backdrop-blur-sm">
              <div className="px-2 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">
                  Impressions
                </p>
                <p className="mt-0.5 text-base font-extrabold tabular-nums">{impressions30d}</p>
              </div>
              <span className="text-white/30">→</span>
              <div className="px-2 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">
                  Views
                </p>
                <p className="mt-0.5 text-base font-extrabold tabular-nums">{views30d}</p>
              </div>
              <span className="text-white/30">→</span>
              <div className="px-2 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/90">
                  Inquiries
                </p>
                <p className="mt-0.5 text-base font-extrabold tabular-nums text-amber-300">{inquiries30d}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 5 KPI Telemetry Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="kpi-card relative overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-sm"
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${k.accent}`} />
                <div className="flex items-start justify-between gap-2 pt-0.5">
                  <p className="text-xs font-semibold text-ink-secondary">{k.label}</p>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${k.iconBg}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold tracking-tight tabular-nums text-ink-primary">
                  {k.value}
                </p>
                <div className="mt-3 flex items-end justify-between gap-2 border-t border-border/60 pt-2.5">
                  <span className="truncate text-[11px] font-medium text-ink-secondary">{k.sub}</span>
                  <MiniSparkline values={k.spark} color={k.sparkColor} />
                </div>
              </div>
            );
          })}
        </section>

        {/* Row 1: 14-Day Engagement Pulse (8 cols) + Catalog Distribution & Ownership (4 cols) */}
        <section className="grid gap-6 xl:grid-cols-12">
          <div className="dashboard-panel p-6 xl:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">14-Day Discovery &amp; Traffic Pulse</h2>
                <p className="text-xs text-ink-secondary">
                  Toggle metrics to compare daily impressions, views, recommendation clicks, and inquiries
                </p>
              </div>
              <span className="rounded-full bg-background px-3 py-1 text-[11px] font-semibold text-ink-secondary">
                Daily Rollup
              </span>
            </div>
            <ActivityAreaChart data={trend} defaultSeries="impressions" heightClass="h-64" />
          </div>

          <div className="dashboard-panel flex flex-col justify-between p-6 xl:col-span-4">
            <div>
              <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
                <div>
                  <h2 className="text-base font-bold text-ink-primary">Listing Health</h2>
                  <p className="text-xs text-ink-secondary">Moderation state share</p>
                </div>
                <span className="rounded-full bg-surface-warm px-2.5 py-1 text-[11px] font-bold tabular-nums text-ink-primary">
                  {stats?.totalProducts ?? 0} items
                </span>
              </div>

              <DonutStatusChart
                segments={[
                  { label: 'Published', value: stats?.publishedProducts ?? 0, color: '#135D4F' },
                  { label: 'Pending Review', value: stats?.pendingApprovals ?? 0, color: '#F3921F' },
                  { label: 'Rejected', value: stats?.rejectedProducts ?? 0, color: '#C94B4B' },
                  { label: 'Drafts / Unlisted', value: otherProducts, color: '#94A3B8' },
                ]}
              />
            </div>

            <div className="mt-5 space-y-2 rounded-xl border border-border bg-background/70 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ink-primary">Official vs Community Split</span>
                <span className="font-bold tabular-nums text-brand-primary">{officialPct}% Official</span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-warm">
                <div
                  className="h-full bg-[#135D4F]"
                  style={{ width: `${Math.max(officialCount > 0 ? 8 : 0, officialPct)}%` }}
                />
                <div
                  className="h-full bg-[#F3921F]"
                  style={{ width: `${Math.max(communityCount > 0 ? 8 : 0, 100 - officialPct)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-ink-secondary">
                <span>DeyNey Official: {officialCount}</span>
                <span>Community: {communityCount}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Row 2: Category Grouped Bar Chart (7 cols) + Tapered Discovery Funnel (5 cols) */}
        <section className="grid gap-6 xl:grid-cols-12">
          <div className="dashboard-panel p-6 xl:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">Category Engagement Comparison</h2>
                <p className="text-xs text-ink-secondary">
                  30-day views, recommendation clicks, and buyer inquiries by category
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#135D4F]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#135D4F]" /> Views
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#1D6AC9]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1D6AC9]" /> Rec Clicks
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F3921F]" /> Inquiries
                </span>
              </div>
            </div>
            <CategoryGroupedBarChart data={categoryPerf} />
          </div>

          <div className="dashboard-panel p-6 xl:col-span-5">
            <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">30-Day Conversion Funnel</h2>
                <p className="text-xs text-ink-secondary">
                  Stage-by-stage progression from impressions to inquiries
                </p>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-[#135D4F]">
                {inquiryRate}% Conv.
              </span>
            </div>

            <div className="flex flex-col items-center space-y-2 py-1">
              {funnelSteps.map((step, i) => {
                const ratio = step.value / maxFunnel;
                const visualWidth = Math.max(46, Math.min(100, Math.round(100 - i * 13 * (1 - ratio * 0.45))));
                return (
                  <div key={step.label} className="flex w-full flex-col items-center">
                    <div
                      className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-white shadow-sm transition-transform hover:scale-[1.01]"
                      style={{
                        width: `${visualWidth}%`,
                        background: `linear-gradient(135deg, ${step.colorFrom}, ${step.colorTo})`,
                      }}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">
                          {i + 1}. {step.label}
                        </p>
                        <p className="mt-0.5 text-[10.5px] font-medium text-white/80">{step.pctOfPrev}</p>
                      </div>
                      <span className="shrink-0 rounded-xl bg-black/20 px-3 py-1 text-sm font-extrabold tabular-nums">
                        {step.value}
                      </span>
                    </div>
                    {i < funnelSteps.length - 1 && (
                      <div className="my-1 flex items-center gap-1 text-ink-secondary/50">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Row 3: Top Performing Products (8 cols) + Top Clicked Recommendations (4 cols) */}
        <section className="grid gap-6 xl:grid-cols-12">
          <div className="dashboard-panel p-6 xl:col-span-8">
            <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">Top Performing Products</h2>
                <p className="text-xs text-ink-secondary">
                  Ranked by detail views, inquiries, and engagement conversion rate
                </p>
              </div>
              <span className="rounded-full bg-surface-warm px-3 py-1 text-[11px] font-bold text-ink-primary">
                Top {topProducts.length}
              </span>
            </div>

            {topProducts.length === 0 ? (
              <p className="py-10 text-center text-xs text-ink-secondary">No product view metrics yet.</p>
            ) : (
              <div className="space-y-3">
                {topProducts.map((p, idx) => {
                  const views = p.viewCount ?? 0;
                  const inq = p.inquiryCount ?? 0;
                  const conv = views > 0 ? ((inq / views) * 100).toFixed(1) : '0.0';
                  const pct = Math.max(6, Math.round((views / maxProductViews) * 100));
                  const thumb = p.images?.[0]?.variants?.thumb || p.images?.[0]?.url;

                  return (
                    <Link
                      key={p._id}
                      href={`/admin/products/${p._id}`}
                      className="group flex items-center gap-3.5 rounded-2xl border border-border/80 bg-background/50 p-3.5 transition-all hover:border-brand-primary/50 hover:bg-surface hover:shadow-sm"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                          idx === 0
                            ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-sm'
                            : idx === 1
                            ? 'bg-slate-200 text-slate-800'
                            : idx === 2
                            ? 'bg-orange-200 text-orange-900'
                            : 'bg-surface-warm text-ink-secondary'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      {thumb ? (
                        <img
                          src={resolveAssetUrl(thumb)}
                          alt={p.title}
                          className="h-12 w-12 shrink-0 rounded-xl border border-border bg-surface object-cover"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-warm text-ink-secondary">
                          <Package className="h-4 w-4" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-ink-primary group-hover:text-brand-primary">
                              {p.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-ink-secondary">
                              {p.categoryId?.name || 'General'} &middot;{' '}
                              <span className="font-semibold text-ink-primary">
                                {formatBdt(p.price, p.priceType)}
                              </span>
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold tabular-nums">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[#135D4F]">
                              <Eye className="h-3 w-3" />
                              {views}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800">
                              <MessageSquare className="h-3 w-3" />
                              {inq}
                            </span>
                            <span className="rounded-full bg-surface-warm px-2.5 py-0.5 text-ink-secondary">
                              {conv}%
                            </span>
                          </div>
                        </div>

                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-warm">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#135D4F] via-[#1E7564] to-[#2FA890] transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="dashboard-panel p-6 xl:col-span-4">
            <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="flex items-center gap-1.5 text-base font-bold text-ink-primary">
                  <Flame className="h-4 w-4 text-[#F3921F]" />
                  Top Rec Clicks
                </h2>
                <p className="text-xs text-ink-secondary">Most clicked recommended items (30d)</p>
              </div>
            </div>

            {topRecommended.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center text-xs text-ink-secondary">
                No recommendation clicks recorded in the last 30 days.
              </div>
            ) : (
              <div className="space-y-3.5">
                {topRecommended.slice(0, 7).map((item, idx) => {
                  const pct = Math.max(8, Math.round((item.clicks / maxRecClicks) * 100));
                  return (
                    <Link
                      key={item.productId}
                      href={`/admin/products/${item.productId}`}
                      className="group block space-y-1.5 rounded-xl border border-border/70 bg-background/50 p-3 transition-colors hover:border-brand-primary/50 hover:bg-surface"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-bold text-ink-primary group-hover:text-brand-primary">
                          {idx + 1}. {item.title || 'Untitled Product'}
                        </span>
                        <span className="shrink-0 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#1D6AC9]">
                          {item.clicks} clicks
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-warm">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#1D6AC9] to-[#60A5FA]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </PortalShell>
  );
}
