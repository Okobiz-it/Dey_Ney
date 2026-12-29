'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  MessageSquare,
  Package,
  Plus,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import {
  ActivityAreaChart,
  DailyTrendPoint,
  DonutStatusChart,
  MiniSparkline,
} from '@/components/PortalArt';
import { formatBdt, portalFetch } from '@/lib/api';
import { DashboardBottomRow } from './DashboardBottomRow';

interface AdminDashboardData {
  stats: {
    totalProducts: number;
    publishedProducts: number;
    pendingApprovals: number;
    rejectedProducts: number;
    officialProductsCount?: number;
    communityProductsCount?: number;
    totalInquiries: number;
    activeConversations: number;
    anonymousVisitorsCount: number;
    uniqueSellersCount?: number;
    totalProductViews?: number;
    orders?: {
      total: number;
      pending: number;
      dispatched: number;
      delivered: number;
      revenue: number;
    };
  };
  dailyTrend?: DailyTrendPoint[];
  topProducts: any[];
  popularCategories: { categoryId: string; name: string; productCount: number; totalViews: number }[];
  recentAuditLogs: any[];
}

export function AdminDashboardClient() {
  const [activityDays, setActivityDays] = useState('15');
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard', activityDays],
    queryFn: () =>
      portalFetch<AdminDashboardData>(`/analytics/admin?days=${activityDays}`).then((r) => r.data),
  });

  const s = data?.stats;
  const trend = data?.dailyTrend || [];
  const orders = s?.orders || { total: 0, pending: 0, dispatched: 0, delivered: 0, revenue: 0 };
  const sellersCount = s?.uniqueSellersCount ?? 0;
  const officialCount = s?.officialProductsCount ?? 0;
  const communityCount = s?.communityProductsCount ?? 0;
  const totalOwned = Math.max(1, officialCount + communityCount);
  const officialPct = Math.round((officialCount / totalOwned) * 100);

  const viewsSeries = trend.map((d) => d.views);
  const clicksSeries = trend.map((d) => d.clicks);
  const impressionsSeries = trend.map((d) => d.impressions);
  const inquiriesSeries = trend.map((d) => d.inquiries);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const primaryKpis = [
    {
      label: 'Published Listings',
      value: s?.publishedProducts ?? 0,
      sub: `${officialCount} official · ${communityCount} community`,
      href: '/admin/products',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-[#135D4F]',
      sparkColor: '#135D4F',
      sparkValues: viewsSeries,
    },
    {
      label: 'Pending Approvals',
      value: s?.pendingApprovals ?? 0,
      sub: (s?.pendingApprovals ?? 0) > 0 ? 'Awaiting moderation' : 'Queue is all clear',
      href: '/admin/approvals',
      icon: Clock,
      iconBg: (s?.pendingApprovals ?? 0) > 0 ? 'bg-amber-100 text-amber-800' : 'bg-amber-50 text-amber-700',
      sparkColor: '#F3921F',
      sparkValues: clicksSeries,
      alert: (s?.pendingApprovals ?? 0) > 0,
    },
    {
      label: 'Orders',
      value: orders.total,
      sub: `${orders.dispatched} dispatched · ${orders.pending} active`,
      href: '/admin/orders',
      icon: ShoppingBag,
      iconBg: 'bg-sky-50 text-[#1D6AC9]',
      sparkColor: '#1D6AC9',
      sparkValues: impressionsSeries,
    },
    {
      label: 'Revenue',
      value: formatBdt(orders.revenue, 'fixed'),
      sub: `${orders.delivered} delivered · Last ${activityDays}d`,
      href: '/admin/orders',
      icon: Banknote,
      iconBg: 'bg-emerald-50 text-[#135D4F]',
      sparkColor: '#7C3AED',
      sparkValues: inquiriesSeries,
    },
  ];

  const categories = data?.popularCategories || [];
  const topProducts = data?.topProducts || [];

  const otherProducts = Math.max(
    0,
    (s?.totalProducts ?? 0) -
      (s?.publishedProducts ?? 0) -
      (s?.pendingApprovals ?? 0) -
      (s?.rejectedProducts ?? 0)
  );

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-6">
        <section className="hero-mesh relative overflow-hidden rounded-2xl p-4 text-white shadow-lg sm:p-6 lg:p-7">
          <div className="hero-dots pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 sm:gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-emerald-100/90">
                  <Calendar className="h-3 w-3 text-amber-300" />
                  {todayFormatted}
                </span>
              </div>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl lg:text-3xl">
                DeyNey Executive Overview
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
                Real-time visibility across listing moderation, DeyNey official orders &amp; couriers, seller growth, and buyer engagement.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(s?.pendingApprovals ?? 0) > 0 && (
                <Link
                  href="/admin/approvals"
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/20 px-4 py-2.5 text-xs font-bold text-amber-100 backdrop-blur-sm transition-colors hover:bg-amber-400/30"
                >
                  <Clock className="h-4 w-4 text-amber-300" />
                  Review Queue
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#17202A]">
                    {s?.pendingApprovals}
                  </span>
                </Link>
              )}
              <Link
                href="/admin/orders"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <ShoppingBag className="h-4 w-4" />
                Orders
              </Link>
              <Link
                href="/admin/products/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3921F] px-4 py-2.5 text-xs font-bold text-[#17202A] shadow-md transition-all hover:-translate-y-0.5 hover:bg-amber-400"
              >
                <Plus className="h-4 w-4" />
                Publish Official Product
              </Link>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {primaryKpis.map((k) => {
            const Icon = k.icon;
            return (
              <Link
                key={k.label}
                href={k.href}
                className={`kpi-card group flex flex-col justify-between rounded-2xl border p-5 shadow-sm ${
                  k.alert
                    ? 'border-amber-300 bg-gradient-to-b from-amber-50/90 to-surface'
                    : 'border-border bg-surface'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink-secondary">{k.label}</p>
                    <div className="mt-2 flex min-h-[36px] items-center gap-2">
                      {isLoading ? (
                        <LoadingSpinner size="sm" />
                      ) : (
                        <span className="text-3xl font-extrabold tracking-tight tabular-nums text-ink-primary">
                          {k.value}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${k.iconBg}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="mt-4 flex items-end justify-between gap-3 border-t border-border/70 pt-3">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
                    <span className="truncate">{k.sub}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-primary group-hover:opacity-100" />
                  </div>
                  <MiniSparkline values={k.sparkValues} color={k.sparkColor} />
                </div>
              </Link>
            );
          })}
        </section>

        <section className="grid gap-6 xl:grid-cols-12">
          <div className="dashboard-panel flex flex-col justify-between p-4 sm:p-6 xl:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">
                  {activityDays}-Day Marketplace Activity
                </h2>
                <p className="text-xs text-ink-secondary">
                  Daily trend of product views across the marketplace
                </p>
              </div>
              <ScrollableSelect
                value={activityDays}
                onValueChange={setActivityDays}
                className="w-36"
                buttonClassName="min-h-[34px] bg-background text-xs font-semibold"
                options={[
                  { value: '7', label: 'Last 7 Days' },
                  { value: '15', label: 'Last 15 Days' },
                  { value: '30', label: 'Last 30 Days' },
                  { value: '90', label: 'Last 90 Days' },
                ]}
              />
            </div>

            <ActivityAreaChart
              data={trend}
              defaultSeries="views"
              heightClass="h-56"
              showSeriesControls={false}
            />

            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
              <Link
                href="/admin/sellers"
                className="group flex items-center gap-3 rounded-xl bg-background/80 px-3.5 py-2.5 transition-colors hover:bg-background"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-brand-primary">
                  <Users className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-ink-secondary">Sellers Reached</p>
                  <p className="text-sm font-extrabold tabular-nums text-ink-primary">{sellersCount}</p>
                </div>
              </Link>

              <Link
                href="/admin/inquiries"
                className="group flex items-center gap-3 rounded-xl bg-background/80 px-3.5 py-2.5 transition-colors hover:bg-background"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <MessageSquare className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-ink-secondary">Buyer Inquiries</p>
                  <p className="text-sm font-extrabold tabular-nums text-ink-primary">
                    {s?.totalInquiries ?? 0}
                  </p>
                </div>
              </Link>

              <Link
                href="/admin/products"
                className="group flex items-center gap-3 rounded-xl bg-background/80 px-3.5 py-2.5 transition-colors hover:bg-background"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[#1D6AC9]">
                  <Package className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-ink-secondary">Total Catalog</p>
                  <p className="text-sm font-extrabold tabular-nums text-ink-primary">
                    {s?.totalProducts ?? 0}
                  </p>
                </div>
              </Link>
            </div>
          </div>

          <div className="dashboard-panel flex flex-col justify-between p-4 sm:p-6 xl:col-span-4">
            <div>
              <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
                <div>
                  <h2 className="text-base font-bold text-ink-primary">Catalog Health</h2>
                  <p className="text-xs text-ink-secondary">Hover a slice to inspect share</p>
                </div>
                <Link
                  href="/admin/approvals"
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  Queue →
                </Link>
              </div>

              <DonutStatusChart
                segments={[
                  { label: 'Published', value: s?.publishedProducts ?? 0, color: '#135D4F' },
                  { label: 'Pending Review', value: s?.pendingApprovals ?? 0, color: '#F3921F' },
                  { label: 'Rejected', value: s?.rejectedProducts ?? 0, color: '#C94B4B' },
                  { label: 'Drafts / Unlisted', value: otherProducts, color: '#94A3B8' },
                ]}
              />
            </div>

            <div className="mt-6 space-y-2 rounded-xl border border-border bg-background/70 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ink-primary">Catalog Ownership Split</span>
                <span className="font-semibold tabular-nums text-ink-secondary">
                  {officialPct}% Official
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-warm">
                <div
                  className="h-full bg-gradient-to-r from-[#135D4F] to-[#248A76] transition-all duration-500"
                  style={{ width: `${Math.max(officialCount > 0 ? 8 : 0, officialPct)}%` }}
                />
                <div
                  className="h-full bg-[#F3921F] transition-all duration-500"
                  style={{ width: `${Math.max(communityCount > 0 ? 8 : 0, 100 - officialPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-medium text-ink-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#135D4F]" />
                  DeyNey Official ({officialCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#F3921F]" />
                  Community ({communityCount})
                </span>
              </div>
            </div>
          </div>
        </section>

        <DashboardBottomRow
          topProducts={topProducts}
          categories={categories}
          recentAuditLogs={data?.recentAuditLogs}
        />
      </div>
    </PortalShell>
  );
}
