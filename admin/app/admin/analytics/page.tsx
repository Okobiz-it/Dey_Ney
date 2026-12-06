'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Eye,
  MessageSquare,
  MousePointerClick,
  Percent,
  TrendingUp,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { DonutStatusChart } from '@/components/PortalArt';
import { portalFetch, resolveAssetUrl } from '@/lib/api';

interface CategoryPerf {
  categoryId: string;
  name: string;
  views: number;
  recClicks: number;
  inquiries: number;
}

function CategoryGroupedBarChart({ data }: { data: CategoryPerf[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const items = data.slice(0, 6);

  if (items.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border bg-background text-xs text-ink-secondary">
        No category engagement metrics recorded yet.
      </div>
    );
  }

  const maxVal = Math.max(
    4,
    ...items.map((c) => Math.max(c.views || 0, c.recClicks || 0, c.inquiries || 0))
  );
  // Round up to a clean ceiling for gridlines
  const niceMax = Math.ceil(maxVal / 4) * 4;
  const chartW = 640;
  const chartH = 240;
  const padLeft = 38;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 46;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const groupW = plotW / items.length;
  const barW = Math.min(18, Math.max(10, (groupW - 22) / 3));

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-64 w-full overflow-visible">
        {/* Horizontal Gridlines & Y-Axis Labels */}
        {ticks.map((t) => {
          const y = padTop + plotH * (1 - t);
          const val = Math.round(niceMax * t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartW - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={t === 0 ? undefined : '4 4'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#64748B] text-[10px] font-medium"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Grouped Bars */}
        {items.map((c, idx) => {
          const cx = padLeft + groupW * idx + groupW / 2;
          const vH = ((c.views || 0) / niceMax) * plotH;
          const rH = ((c.recClicks || 0) / niceMax) * plotH;
          const iH = ((c.inquiries || 0) / niceMax) * plotH;
          const isHovered = hoveredIdx === idx;
          const shortName = c.name.length > 13 ? `${c.name.slice(0, 12)}…` : c.name;

          return (
            <g
              key={c.categoryId}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {isHovered && (
                <rect
                  x={padLeft + groupW * idx + 4}
                  y={padTop}
                  width={groupW - 8}
                  height={plotH}
                  rx={8}
                  fill="#F1F5F9"
                />
              )}

              {/* Views bar */}
              <rect
                x={cx - barW * 1.5 - 2}
                y={padTop + plotH - vH}
                width={barW}
                height={Math.max(2, vH)}
                rx={4}
                fill="#135D4F"
              />
              {/* Rec Clicks bar */}
              <rect
                x={cx - barW * 0.5}
                y={padTop + plotH - rH}
                width={barW}
                height={Math.max(2, rH)}
                rx={4}
                fill="#1D6AC9"
              />
              {/* Inquiries bar */}
              <rect
                x={cx + barW * 0.5 + 2}
                y={padTop + plotH - iH}
                width={barW}
                height={Math.max(2, iH)}
                rx={4}
                fill="#F3921F"
              />

              {/* X-axis category label */}
              <text
                x={cx}
                y={padTop + plotH + 18}
                textAnchor="middle"
                className={`text-[10px] font-semibold ${
                  isHovered ? 'fill-[#0F172A]' : 'fill-[#475569]'
                }`}
              >
                {shortName}
              </text>
              <text
                x={cx}
                y={padTop + plotH + 31}
                textAnchor="middle"
                className="fill-[#94A3B8] text-[9px] font-medium"
              >
                {c.views}v / {c.recClicks}c / {c.inquiries}i
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && items[hoveredIdx] && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs">
          <span className="font-bold text-ink-primary">{items[hoveredIdx].name}</span>
          <div className="flex items-center gap-4 tabular-nums">
            <span className="font-semibold text-[#135D4F]">
              {items[hoveredIdx].views} Views
            </span>
            <span className="font-semibold text-[#1D6AC9]">
              {items[hoveredIdx].recClicks} Rec Clicks
            </span>
            <span className="font-semibold text-[#D97706]">
              {items[hoveredIdx].inquiries} Inquiries
            </span>
          </div>
        </div>
      )}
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
  const rec = recQuery.data;

  const views30d = rec?.productViews ?? 0;
  const inquiries30d = rec?.inquiries ?? 0;
  const inquiryRate = views30d > 0 ? ((inquiries30d / views30d) * 100).toFixed(1) : '0.0';

  const kpis = [
    {
      label: 'Rec Impressions (30d)',
      value: rec?.impressions ?? 0,
      sub: 'Homepage & widget reach',
      icon: TrendingUp,
      accent: 'border-t-[#135D4F]',
      iconBg: 'bg-emerald-50 text-[#135D4F]',
    },
    {
      label: 'Rec Clicks (30d)',
      value: rec?.clicks ?? 0,
      sub: 'Recommended item taps',
      icon: MousePointerClick,
      accent: 'border-t-[#1D6AC9]',
      iconBg: 'bg-sky-50 text-[#1D6AC9]',
    },
    {
      label: 'Rec CTR',
      value: `${rec?.ctrPercent ?? 0}%`,
      sub: 'Click-through efficiency',
      icon: Percent,
      accent: 'border-t-[#F3921F]',
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Product Views (30d)',
      value: views30d,
      sub: 'Detail page visits',
      icon: Eye,
      accent: 'border-t-[#1E7564]',
      iconBg: 'bg-emerald-50 text-[#1E7564]',
    },
    {
      label: 'Buyer Inquiries (30d)',
      value: inquiries30d,
      sub: `${inquiryRate}% view-to-inquiry`,
      icon: MessageSquare,
      accent: 'border-t-[#7C3AED]',
      iconBg: 'bg-violet-50 text-violet-700',
    },
  ];

  const categoryPerf = (rec?.categoryPerformance || []) as CategoryPerf[];
  const topProducts = (adminQuery.data?.topProducts || []) as any[];
  const maxProductViews = Math.max(1, ...topProducts.map((p) => p.viewCount || 0));

  const funnelSteps = [
    {
      label: 'Recommendation Impressions',
      value: rec?.impressions ?? 0,
      color: '#135D4F',
      pctOfPrev: '100% base',
    },
    {
      label: 'Product Detail Views',
      value: views30d,
      color: '#1E7564',
      pctOfPrev:
        (rec?.impressions ?? 0) > 0
          ? `${(((views30d) / rec.impressions) * 100).toFixed(1)}% of impressions`
          : '—',
    },
    {
      label: 'Recommendation Clicks',
      value: rec?.clicks ?? 0,
      color: '#1D6AC9',
      pctOfPrev: `${rec?.ctrPercent ?? 0}% CTR`,
    },
    {
      label: 'Buyer Inquiries',
      value: inquiries30d,
      color: '#F3921F',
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
        {/* Top Executive Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-6 py-4 shadow-sm">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-primary">
              <BarChart3 className="h-5 w-5 text-brand-primary" />
              Marketplace Analytics &amp; Insights
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Real-time overview of listing moderation health, category demand, discovery funnel, and top products.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-brand-primary">
            <Activity className="h-3.5 w-3.5" />
            Last 30 Days Live Metrics
          </span>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className={`rounded-xl border border-t-4 border-border bg-surface p-4 shadow-sm transition-shadow hover:shadow-md ${k.accent}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink-secondary">{k.label}</p>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${k.iconBg}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-ink-primary">{k.value}</p>
                <p className="mt-1 text-[11px] text-ink-secondary">{k.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Row 1: Catalog Donut (4 cols) + Category SVG Grouped Bar Chart (8 cols) */}
        <div className="grid gap-6 xl:grid-cols-12">
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm xl:col-span-4">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-ink-primary">Listing Moderation Health</h2>
              <span className="text-xs font-semibold text-ink-secondary">
                {stats?.totalProducts ?? 0} total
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
          </section>

          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm xl:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Category Engagement Comparison</h2>
                <p className="text-[11px] text-ink-secondary">
                  Hover any category column to inspect views, recommendation clicks, and buyer inquiries.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#135D4F]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#135D4F]" /> Views
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#1D6AC9]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#1D6AC9]" /> Rec Clicks
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#F3921F]" /> Inquiries
                </span>
              </div>
            </div>
            <CategoryGroupedBarChart data={categoryPerf} />
          </section>
        </div>

        {/* Row 2: Discovery Funnel (5 cols) + Top Performing Products Leaderboard (7 cols) */}
        <div className="grid gap-6 xl:grid-cols-12">
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm xl:col-span-5">
            <div className="mb-4 border-b border-border pb-3">
              <h2 className="text-sm font-bold text-ink-primary">30-Day Discovery Funnel</h2>
              <p className="text-[11px] text-ink-secondary">
                Step-by-step drop-off from recommendation impressions to buyer inquiries.
              </p>
            </div>
            <div className="space-y-4">
              {funnelSteps.map((step, i) => {
                const widthPct = Math.max(6, Math.round((step.value / maxFunnel) * 100));
                return (
                  <div key={step.label} className="rounded-lg border border-border bg-background p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-ink-primary">
                        {i + 1}. {step.label}
                      </span>
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                        {step.pctOfPrev}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-warm">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${widthPct}%`, backgroundColor: step.color }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs font-extrabold tabular-nums text-ink-primary">
                        {step.value}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm xl:col-span-7">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Top Performing Products</h2>
                <p className="text-[11px] text-ink-secondary">Ranked by total product detail views</p>
              </div>
              <span className="rounded-full bg-surface-warm px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
                Top {topProducts.length}
              </span>
            </div>

            {topProducts.length === 0 ? (
              <p className="py-10 text-center text-xs text-ink-secondary">No product view metrics yet.</p>
            ) : (
              <div className="space-y-3">
                {topProducts.map((p, idx) => {
                  const pct = Math.max(5, Math.round(((p.viewCount || 0) / maxProductViews) * 100));
                  const thumb = p.images?.[0]?.variants?.thumb || p.images?.[0]?.url;
                  return (
                    <div
                      key={p._id}
                      className="flex items-center gap-3 rounded-xl border border-border bg-background p-3 transition-colors hover:border-brand-primary/50"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          idx === 0
                            ? 'bg-amber-100 text-amber-800'
                            : idx === 1
                            ? 'bg-slate-200 text-slate-700'
                            : idx === 2
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-surface-warm text-ink-secondary'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      {thumb && (
                        <img
                          src={resolveAssetUrl(thumb)}
                          alt={p.title}
                          className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-bold text-ink-primary">{p.title}</span>
                          <span className="shrink-0 tabular-nums text-[11px] font-semibold text-ink-secondary">
                            {p.viewCount ?? 0} views &middot; {p.inquiryCount ?? 0} inq
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-warm">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#135D4F] to-[#247C6B]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
