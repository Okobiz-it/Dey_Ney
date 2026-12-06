'use client';

import { useQuery } from '@tanstack/react-query';
import { Eye, MessageSquare, MousePointerClick, Percent, TrendingUp } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

export default function AdminAnalyticsPage() {
  const adminQuery = useQuery({
    queryKey: ['admin-analytics-overview'],
    queryFn: () => portalFetch<any>('/analytics/admin').then((r) => r.data),
  });

  const recQuery = useQuery({
    queryKey: ['admin-rec-analytics'],
    queryFn: () => portalFetch<any>('/recommendations/analytics').then((r) => r.data),
  });

  const rec = recQuery.data;
  const kpis = [
    { label: 'Rec Impressions (30d)', value: rec?.impressions ?? 0, icon: TrendingUp },
    { label: 'Rec Clicks (30d)', value: rec?.clicks ?? 0, icon: MousePointerClick },
    { label: 'Rec CTR', value: `${rec?.ctrPercent ?? 0}%`, icon: Percent },
    { label: 'Product Views (30d)', value: rec?.productViews ?? 0, icon: Eye },
    { label: 'Inquiries (30d)', value: rec?.inquiries ?? 0, icon: MessageSquare },
  ];

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">Marketplace &amp; Recommendation Analytics</h1>
          <p className="text-xs text-ink-secondary">
            Real-time engagement, discovery click-through rate, and category performance across DeyNey.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="kpi-card rounded border border-border bg-surface p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-ink-secondary">{k.label}</p>
                  <span className="flex h-7 w-7 items-center justify-center rounded bg-emerald-50 text-brand-primary">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-ink-primary">{k.value}</p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded border border-border bg-surface p-5 shadow-sm">
            <h2 className="border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
              Top Performing Products
            </h2>
            {!(adminQuery.data?.topProducts || []).length ? (
              <p className="py-6 text-center text-xs text-ink-secondary">No product view metrics yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border text-xs">
                {(adminQuery.data?.topProducts || []).map((p: any) => (
                  <li key={p._id} className="flex items-center justify-between gap-2 py-2.5">
                    <span className="truncate font-semibold text-ink-primary">{p.title}</span>
                    <span className="shrink-0 rounded bg-surface-warm px-2 py-0.5 tabular-nums text-ink-secondary">
                      {p.viewCount} views &middot; {p.inquiryCount} inq
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded border border-border bg-surface p-5 shadow-sm">
            <h2 className="border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
              Recommendation Performance by Category
            </h2>
            {!(rec?.categoryPerformance || []).length ? (
              <p className="py-6 text-center text-xs text-ink-secondary">No category metrics yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border text-xs">
                {(rec?.categoryPerformance || []).map((c: any) => (
                  <li key={c.categoryId} className="flex items-center justify-between gap-2 py-2.5">
                    <span className="truncate font-semibold text-ink-primary">{c.name || 'Category'}</span>
                    <span className="shrink-0 rounded bg-surface-warm px-2 py-0.5 tabular-nums text-ink-secondary">
                      {c.views} views &middot; {c.recClicks} clicks &middot; {c.inquiries} inq
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
