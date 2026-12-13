'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Mail, MapPin, MessageCircle, Package, Phone, Search, Users } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { PaginationBar } from '@/components/PaginationBar';
import { formatWaMeNumber, portalFetch } from '@/lib/api';

export default function AdminSellersPage() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const sellersQuery = useQuery({
    queryKey: ['admin-sellers', q, page],
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (q.trim()) sp.set('q', q.trim());
      return portalFetch<{
        summary: {
          uniqueSellersReached: number;
          totalListingsSubmitted: number;
          approvedListingsTotal: number;
        };
        sellers: any[];
      }>(`/analytics/sellers?${sp.toString()}`);
    },
  });

  const summary = sellersQuery.data?.data?.summary;
  const sellers = sellersQuery.data?.data?.sellers || [];
  const meta = sellersQuery.data?.meta;

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">Community Sellers Directory</h1>
          <p className="text-xs text-ink-secondary">
            Unique seller profiles are saved permanently here even if their product listings expire or are deleted.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-ink-secondary">Unique Sellers Reached</p>
              <Users className="h-4 w-4 text-brand-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary">
              {summary?.uniqueSellersReached ?? 0}
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-ink-secondary">Total Listings Submitted</p>
              <Package className="h-4 w-4 text-brand-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary">
              {summary?.totalListingsSubmitted ?? 0}
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-ink-secondary">Approved Listings</p>
              <CheckCircle2 className="h-4 w-4 text-success" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-success">
              {summary?.approvedListingsTotal ?? 0}
            </p>
          </div>
        </div>

        <div className="rounded border border-border bg-surface p-3.5 shadow-sm">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              placeholder="Search seller by name, mobile, email, or district..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="min-h-[38px] w-full rounded border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="portal-table-wrap rounded border border-border bg-surface shadow-sm">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="whitespace-nowrap border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Seller</th>
                <th scope="col" className="p-3">Contact Channels</th>
                <th scope="col" className="p-3">District</th>
                <th scope="col" className="p-3">Listings</th>
                <th scope="col" className="p-3">Latest Item</th>
                <th scope="col" className="p-3">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sellers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-ink-secondary">
                    No community sellers recorded yet. Sellers appear here automatically when listings are submitted.
                  </td>
                </tr>
              ) : (
                sellers.map((s) => (
                  <tr key={s._id} className="hover:bg-surface-warm">
                    <td className="p-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-brand-primary text-[11px] font-bold text-white">
                          {String(s.name || 'S').slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-bold text-ink-primary">{s.name}</p>
                          <p className="text-[11px] text-ink-secondary">{s.mobile}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 space-y-1">
                      <div className="flex flex-wrap gap-1.5">
                        <a
                          href={`tel:${s.mobile}`}
                          className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-[11px] font-medium hover:border-brand-primary"
                        >
                          <Phone className="h-3 w-3 text-brand-primary" />
                          Call
                        </a>
                        {s.whatsapp && (
                          <a
                            href={`https://wa.me/${formatWaMeNumber(s.whatsapp)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WhatsApp
                          </a>
                        )}
                        {s.email && (
                          <a
                            href={`mailto:${s.email}`}
                            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-[11px] text-ink-secondary"
                          >
                            <Mail className="h-3 w-3" />
                            Email
                          </a>
                        )}
                      </div>
                      {s.messenger && (
                        <p className="text-[10px] text-blue-700">Messenger: {s.messenger}</p>
                      )}
                    </td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1 text-ink-primary">
                        <MapPin className="h-3 w-3 text-accent" />
                        {s.district || 'Dhaka'}
                      </span>
                    </td>
                    <td className="p-3 tabular-nums">
                      <span className="font-bold text-ink-primary">{s.totalListings}</span>
                      <span className="ml-1 text-ink-secondary">
                        ({s.approvedListings} approved)
                      </span>
                    </td>
                    <td className="p-3 max-w-[180px] truncate text-ink-secondary">
                      {s.lastListingTitle || '—'}
                    </td>
                    <td className="p-3 text-ink-secondary">
                      {new Date(s.lastSubmittedAt).toLocaleDateString('en-BD')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={meta?.page || page}
          totalPages={meta?.totalPages || 1}
          total={meta?.total || sellers.length}
          limit={meta?.limit || 20}
          onPageChange={(next) => setPage(next)}
        />
      </div>
    </PortalShell>
  );
}
