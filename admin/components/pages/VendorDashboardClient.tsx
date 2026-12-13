'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  MessagesSquare,
  Package,
  XCircle,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { DonutStatusChart } from '@/components/PortalArt';
import { portalFetch } from '@/lib/api';

interface VendorAnalytics {
  stats: {
    totalListings: number;
    approvedListings: number;
    pendingListings: number;
    rejectedListings: number;
    outOfStockListings: number;
    totalViews: number;
    totalClicks: number;
    totalInquiries: number;
    activeConversations: number;
  };
  recentInquiries: {
    _id: string;
    customerName: string;
    productTitleSnapshot: string;
    status: string;
    createdAt: string;
  }[];
  topProducts: {
    _id: string;
    title: string;
    viewCount: number;
    inquiryCount: number;
    chatCount: number;
    availability: string;
  }[];
}

export default function VendorDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['vendor-analytics'],
    queryFn: () => portalFetch<VendorAnalytics>('/analytics/vendor').then((r) => r.data),
  });

  const stats = data?.stats;

  const cards = [
    { label: 'Total Listings', value: stats?.totalListings ?? 0, icon: Package, tone: 'bg-emerald-50 text-brand-primary' },
    { label: 'Approved Live', value: stats?.approvedListings ?? 0, icon: CheckCircle2, tone: 'bg-emerald-50 text-success' },
    { label: 'Pending Review', value: stats?.pendingListings ?? 0, icon: Clock, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Rejected', value: stats?.rejectedListings ?? 0, icon: XCircle, tone: 'bg-rose-50 text-danger' },
    { label: 'Out of Stock', value: stats?.outOfStockListings ?? 0, icon: AlertTriangle, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Product Views', value: stats?.totalViews ?? 0, icon: Eye, tone: 'bg-emerald-50 text-brand-primary' },
    { label: 'Inquiries', value: stats?.totalInquiries ?? 0, icon: MessageSquare, tone: 'bg-emerald-50 text-brand-primary' },
    { label: 'Active Chats', value: stats?.activeConversations ?? 0, icon: MessagesSquare, tone: 'bg-amber-50 text-amber-800' },
  ];

  const draftCount = Math.max(
    0,
    (stats?.totalListings ?? 0) -
      (stats?.approvedListings ?? 0) -
      (stats?.pendingListings ?? 0) -
      (stats?.rejectedListings ?? 0)
  );

  return (
    <PortalShell portalKind="vendor">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink-primary">Vendor Dashboard</h1>
            <p className="text-xs text-ink-secondary">Live performance metrics from your store catalog</p>
          </div>
          <Link
            href="/vendor/products/new"
            className="rounded-full bg-brand-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary"
          >
            + Add New Product
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="kpi-card rounded-2xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-ink-secondary">{c.label}</p>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${c.tone}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-ink-primary">
                  {isLoading ? '—' : c.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-bold text-ink-primary">Listing Status Breakdown</h2>
            <DonutStatusChart
              segments={[
                { label: 'Approved Live', value: stats?.approvedListings ?? 0, color: '#135D4F' },
                { label: 'Pending Review', value: stats?.pendingListings ?? 0, color: '#D99A4A' },
                { label: 'Rejected', value: stats?.rejectedListings ?? 0, color: '#C94B4B' },
                { label: 'Drafts', value: draftCount, color: '#94A3B8' },
              ]}
            />
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink-primary">Top Approved Listings</h2>
              <Link href="/vendor/products" className="text-xs font-semibold text-brand-primary hover:underline">
                Manage all
              </Link>
            </div>
            {!data?.topProducts?.length ? (
              <p className="text-xs text-ink-secondary">No approved products yet.</p>
            ) : (
              <div className="portal-table-wrap">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-ink-secondary">
                      <th scope="col" className="py-2 pr-3">Product</th>
                      <th scope="col" className="py-2 px-2">Views</th>
                      <th scope="col" className="py-2 px-2">Inq</th>
                      <th scope="col" className="py-2 pl-2">Chats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.topProducts.map((p) => (
                      <tr key={p._id}>
                        <td className="py-2.5 pr-3 font-semibold text-ink-primary">{p.title}</td>
                        <td className="py-2.5 px-2 tabular-nums">{p.viewCount}</td>
                        <td className="py-2.5 px-2 tabular-nums">{p.inquiryCount}</td>
                        <td className="py-2.5 pl-2 tabular-nums">{p.chatCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink-primary">Recent Customer Inquiries</h2>
              <Link href="/vendor/inquiries" className="text-xs font-semibold text-brand-primary hover:underline">
                Open inbox
              </Link>
            </div>
            {!data?.recentInquiries?.length ? (
              <p className="text-xs text-ink-secondary">No customer inquiries received yet.</p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {data.recentInquiries.map((inq) => (
                  <li key={inq._id} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0 pr-3">
                      <p className="truncate font-semibold text-ink-primary">{inq.customerName}</p>
                      <p className="truncate text-ink-secondary">{inq.productTitleSnapshot}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface-warm px-2.5 py-0.5 font-semibold capitalize">
                      {inq.status}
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
