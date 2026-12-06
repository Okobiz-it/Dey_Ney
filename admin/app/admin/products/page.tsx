'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { formatBdt, portalFetch } from '@/lib/api';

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
          <h1 className="text-xl font-bold text-ink-primary">Marketplace Products</h1>
          <Link
            href="/admin/products/new"
            className="rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white"
          >
            + Publish Admin Product
          </Link>
        </div>

        <div className="flex flex-wrap gap-3 rounded-xl border border-border bg-surface p-3.5 text-sm">
          <input
            type="search"
            placeholder="Search products..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-[38px] flex-1 min-w-[200px] rounded-lg border border-border bg-background px-3"
          />
          <select
            value={ownership}
            onChange={(e) => setOwnership(e.target.value)}
            className="min-h-[38px] rounded-lg border border-border bg-background px-3"
          >
            <option value="">All Owners</option>
            <option value="vendor">Vendor Listings</option>
            <option value="admin">Admin Official</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-h-[38px] rounded-lg border border-border bg-background px-3"
          >
            <option value="">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending_review">Pending Review</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="portal-table-wrap rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Title</th>
                <th scope="col" className="p-3">Owner</th>
                <th scope="col" className="p-3">Category</th>
                <th scope="col" className="p-3">Price</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data || []).map((p) => (
                <tr key={p._id}>
                  <td className="p-3 font-semibold text-ink-primary">{p.title}</td>
                  <td className="p-3">
                    {p.ownershipType === 'admin' ? 'Admin Official' : p.vendorId?.businessName || 'Vendor'}
                  </td>
                  <td className="p-3">{p.categoryId?.name || '—'}</td>
                  <td className="p-3 font-medium">{formatBdt(p.price, p.priceType)}</td>
                  <td className="p-3 capitalize">{p.status}</td>
                  <td className="p-3 text-right space-x-2">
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
