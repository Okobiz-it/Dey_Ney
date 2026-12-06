'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, Search } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { formatBdt, portalFetch } from '@/lib/api';

const STATUS_BADGE: Record<string, string> = {
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending_review: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  suspended: 'bg-rose-50 text-rose-800 border-rose-200',
  draft: 'bg-surface-warm text-ink-secondary border-border',
  archived: 'bg-surface-warm text-ink-secondary border-border',
};

export default function AdminProductsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [ownership, setOwnership] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-products', q, status, ownership],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (q) sp.set('q', q);
      if (status) sp.set('status', status);
      if (ownership) sp.set('ownershipType', ownership);
      return portalFetch<any[]>(`/products/admin?${sp.toString()}`).then((r) => r.data);
    },
  });

  const updateStatus = async (id: string, nextStatus: string) => {
    await portalFetch(`/products/admin/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    void qc.invalidateQueries({ queryKey: ['admin-products'] });
  };

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink-primary">Marketplace Products</h1>
            <p className="text-xs text-ink-secondary">
              Manage DeyNey official products and community-submitted listings.
            </p>
          </div>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 rounded bg-brand-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary"
          >
            <Plus className="h-3.5 w-3.5" />
            Publish Official Product
          </Link>
        </div>

        <div className="flex flex-wrap gap-3 rounded border border-border bg-surface p-3.5 text-sm shadow-sm">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              placeholder="Search products..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="min-h-[38px] w-full rounded border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
          <select
            value={ownership}
            onChange={(e) => setOwnership(e.target.value)}
            className="min-h-[38px] rounded border border-border bg-background px-3 text-xs font-medium"
          >
            <option value="">All Owners</option>
            <option value="vendor">Community Sellers</option>
            <option value="admin">DeyNey Official</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-h-[38px] rounded border border-border bg-background px-3 text-xs font-medium"
          >
            <option value="">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending_review">Pending Review</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="portal-table-wrap rounded border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Title</th>
                <th scope="col" className="p-3">Owner / Seller</th>
                <th scope="col" className="p-3">Category</th>
                <th scope="col" className="p-3">Price</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data || []).map((p) => (
                <tr key={p._id} className="hover:bg-surface-warm">
                  <td className="p-3 font-semibold text-ink-primary">{p.title}</td>
                  <td className="p-3">
                    {p.ownershipType === 'admin'
                      ? 'DeyNey Official'
                      : p.sellerInfo?.name || p.vendorId?.businessName || 'Community Seller'}
                  </td>
                  <td className="p-3 text-ink-secondary">{p.categoryId?.name || '—'}</td>
                  <td className="p-3 font-semibold tabular-nums">
                    {p.listingType === 'donate' || p.price === 0
                      ? 'Give for Free'
                      : formatBdt(p.price, p.priceType)}
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        STATUS_BADGE[p.status] || 'border-border bg-surface-warm text-ink-secondary'
                      }`}
                    >
                      {String(p.status).replace('_', ' ')}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-3">
                    <Link
                      href={`/admin/approvals/${p._id}`}
                      className="inline-flex items-center gap-1 font-semibold text-ink-secondary hover:text-brand-primary"
                    >
                      <Eye className="h-3 w-3" />
                      Details
                    </Link>
                    <Link href={`/admin/products/${p._id}/edit`} className="font-semibold text-brand-primary hover:underline">
                      Edit
                    </Link>
                    {p.status !== 'suspended' ? (
                      <button
                        type="button"
                        onClick={() => void updateStatus(p._id, 'suspended')}
                        className="font-semibold text-danger hover:underline"
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void updateStatus(p._id, 'approved')}
                        className="font-semibold text-success hover:underline"
                      >
                        Restore
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PortalShell>
  );
}
