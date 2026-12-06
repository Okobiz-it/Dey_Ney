'use client';

import { useQuery } from '@tanstack/react-query';
import { Eye, MessageSquare, MousePointerClick, Percent, Sparkles } from 'lucide-react';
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
    { label: 'Rec Impressions (30d)', value: rec?.impressions ?? 0, icon: Sparkles },
    { label: 'Rec Clicks (30d)', value: rec?.clicks ?? 0, icon: MousePointerClick },
    { label: 'Rec CTR', value: `${rec?.ctrPercent ?? 0}%`, icon: Percent },
    { label: 'Product Views (30d)', value: rec?.productViews ?? 0, icon: Eye },
    { label: 'Inquiries (30d)', value: rec?.inquiries ?? 0, icon: MessageSquare },
  ];

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-ink-primary">Marketplace &amp; Recommendation Analytics</h1>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="kpi-card rounded-2xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-ink-secondary">{k.label}</p>
                  <Icon className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-ink-primary">{k.value}</p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-sm font-bold text-ink-primary">Top Performing Products</h2>
            <ul className="mt-3 divide-y divide-border text-xs">
              {(adminQuery.data?.topProducts || []).map((p: any) => (
                <li key={p._id} className="flex justify-between py-2.5">
                  <span className="font-semibold text-ink-primary">{p.title}</span>
                  <span className="tabular-nums text-ink-secondary">
                    {p.viewCount} views &middot; {p.inquiryCount} inq
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-sm font-bold text-ink-primary">Recommendation Performance by Category</h2>
            <ul className="mt-3 divide-y divide-border text-xs">
              {(rec?.categoryPerformance || []).map((c: any) => (
                <li key={c.categoryId} className="flex justify-between py-2.5">
                  <span className="font-semibold text-ink-primary">{c.name || 'Category'}</span>
                  <span className="tabular-nums text-ink-secondary">
                    {c.views} views &middot; {c.recClicks} rec clicks &middot; {c.inquiries} inquiries
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
