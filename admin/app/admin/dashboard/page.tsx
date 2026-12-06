'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  MessagesSquare,
  Package,
  Store,
  UserCheck,
  Users,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { DonutStatusChart } from '@/components/PortalArt';
import { portalFetch } from '@/lib/api';

interface AdminDashboardData {
  stats: {
    totalProducts: number;
    publishedProducts: number;
    pendingApprovals: number;
    rejectedProducts: number;
    activeVendors: number;
    pendingVendors: number;
    totalInquiries: number;
    activeConversations: number;
    anonymousVisitorsCount: number;
  };
  topProducts: any[];
  popularCategories: { categoryId: string; name: string; productCount: number; totalViews: number }[];
  recentAuditLogs: any[];
}

export default function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => portalFetch<AdminDashboardData>('/analytics/admin').then((r) => r.data),
  });

  const s = data?.stats;
  const kpis = [
    { label: 'Published Products', value: s?.publishedProducts ?? 0, href: '/admin/products', icon: CheckCircle2, tone: 'bg-emerald-50 text-success' },
    { label: 'Pending Approvals', value: s?.pendingApprovals ?? 0, href: '/admin/approvals', icon: Clock, tone: 'bg-amber-50 text-amber-700', highlight: true },
    { label: 'Active Vendors', value: s?.activeVendors ?? 0, href: '/admin/vendors', icon: Store, tone: 'bg-emerald-50 text-brand-primary' },
    { label: 'Pending Vendors', value: s?.pendingVendors ?? 0, href: '/admin/vendors?status=pending', icon: UserCheck, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Total Inquiries', value: s?.totalInquiries ?? 0, href: '/admin/inquiries', icon: MessageSquare, tone: 'bg-emerald-50 text-brand-primary' },
    { label: 'Active Live Chats', value: s?.activeConversations ?? 0, href: '/admin/chats', icon: MessagesSquare, tone: 'bg-emerald-50 text-brand-secondary' },
    { label: 'Anonymous Visitors', value: s?.anonymousVisitorsCount ?? 0, href: '/admin/customers', icon: Users, tone: 'bg-surface-warm text-ink-primary' },
    { label: 'Catalog Items', value: s?.totalProducts ?? 0, href: '/admin/products', icon: Package, tone: 'bg-surface-warm text-brand-primary' },
  ];

  const maxCatViews = Math.max(1, ...(data?.popularCategories || []).map((c) => c.totalViews || c.productCount));
  const otherProducts = Math.max(
    0,
    (s?.totalProducts ?? 0) -
      (s?.publishedProducts ?? 0) -
      (s?.pendingApprovals ?? 0) -
      (s?.rejectedProducts ?? 0)
  );

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink-primary">Marketplace Control Overview</h1>
            <p className="text-xs text-ink-secondary">
              Central operational metrics across vendors, moderation queues, and inquiries
            </p>
          </div>
          <Link
            href="/admin/products/new"
            className="rounded-full bg-brand-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary"
          >
            + Publish Official Product
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <Link
                key={k.label}
                href={k.href}
                className={`kpi-card rounded-2xl border p-4 ${
                  k.highlight && (s?.pendingApprovals ?? 0) > 0
                    ? 'border-amber-300 bg-amber-50/75'
                    : 'border-border bg-surface'
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-ink-secondary">{k.label}</p>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${k.tone}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-ink-primary">
                  {isLoading ? '—' : k.value}
                </p>
              </Link>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-bold text-ink-primary">Catalog Moderation Health</h2>
            <DonutStatusChart
              segments={[
                { label: 'Published', value: s?.publishedProducts ?? 0, color: '#135D4F' },
                { label: 'Pending Review', value: s?.pendingApprovals ?? 0, color: '#D99A4A' },
                { label: 'Rejected', value: s?.rejectedProducts ?? 0, color: '#C94B4B' },
                { label: 'Drafts / Other', value: otherProducts, color: '#94A3B8' },
              ]}
            />
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-sm font-bold text-ink-primary">Category Engagement &amp; Supply</h2>
            <div className="mt-4 space-y-3.5">
              {!data?.popularCategories?.length ? (
                <p className="text-xs text-ink-secondary">No category metrics yet.</p>
              ) : (
                data.popularCategories.map((cat) => {
                  const pct = Math.min(
                    100,
                    Math.round(((cat.totalViews || cat.productCount) / maxCatViews) * 100)
                  );
                  return (
                    <div key={cat.categoryId} className="space-y-1.5 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{cat.name || 'Uncategorized'}</span>
                        <span className="tabular-nums text-ink-secondary">
                          {cat.productCount} items &middot; {cat.totalViews} views
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-surface-warm">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-brand-primary to-brand-secondary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink-primary">Recent Audit Trail</h2>
              <Link href="/admin/audit-logs" className="text-xs font-semibold text-brand-primary hover:underline">
                View all
              </Link>
            </div>
            {!data?.recentAuditLogs?.length ? (
              <p className="text-xs text-ink-secondary">No administrative actions recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {data.recentAuditLogs.map((log) => (
                  <li key={log._id} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0 pr-3">
                      <span className="block truncate font-semibold text-ink-primary">{log.action}</span>
                      <span className="text-ink-secondary">
                        by {log.actorId?.name || log.actorRole}
                      </span>
                    </div>
                    <span className="shrink-0 text-ink-secondary">
                      {new Date(log.createdAt).toLocaleDateString('en-BD')}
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
