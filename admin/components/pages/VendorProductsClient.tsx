'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { formatBdt, portalFetch } from '@/lib/api';

export default function VendorProductsPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ['vendor-products', statusFilter, q],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (statusFilter) sp.set('status', statusFilter);
      if (q) sp.set('q', q);
      return portalFetch<any[]>(`/products/vendor/mine?${sp.toString()}`);
    },
  });

  const submitForReview = async (id: string) => {
    try {
      await portalFetch(`/products/vendor/${id}/submit`, { method: 'POST' });
      setActionMsg('Product submitted for administrator review.');
      void qc.invalidateQueries({ queryKey: ['vendor-products'] });
    } catch (err) {
      setActionMsg((err as Error).message);
    }
  };

  const confirmArchive = async () => {
    if (!archiveId) return;
    await portalFetch(`/products/vendor/${archiveId}`, { method: 'DELETE' });
    setArchiveId(null);
    void qc.invalidateQueries({ queryKey: ['vendor-products'] });
  };

  const items = productsQuery.data?.data || [];

  return (
    <PortalShell portalKind="vendor">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-ink-primary">My Product Listings</h1>
          <Link
            href="/vendor/products/new"
            className="rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-secondary"
          >
            + Create Listing
          </Link>
        </div>

        <div className="flex flex-wrap gap-3 rounded-xl border border-border bg-surface p-3.5">
          <input
            type="search"
            placeholder="Search your products..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-[38px] flex-1 min-w-[200px] rounded-lg border border-border bg-background px-3 text-sm"
          />
          <ScrollableSelect
            value={statusFilter}
            onValueChange={setStatusFilter}
            className="w-44"
            buttonClassName="min-h-[38px] bg-background text-sm"
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'draft', label: 'Draft' },
              { value: 'pending_review', label: 'Pending Review' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
        </div>

        {actionMsg && (
          <div role="status" className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
            {actionMsg}
          </div>
        )}

        <div className="portal-table-wrap rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Vendor product listings</caption>
            <thead>
              <tr className="border-b border-border text-xs font-semibold text-ink-secondary">
                <th scope="col" className="p-3">Product</th>
                <th scope="col" className="p-3">Category</th>
                <th scope="col" className="p-3">Price</th>
                <th scope="col" className="p-3">Stock</th>
                <th scope="col" className="p-3">Moderation Status</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-ink-secondary">
                    No product listings found. Create your first product to submit for review.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p._id} className="hover:bg-background/60">
                    <td className="p-3 font-semibold text-ink-primary">
                      {p.title}
                      {p.hasPendingRevision && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900">
                          Revision Pending
                        </span>
                      )}
                      {p.status === 'rejected' && p.rejectionReason && (
                        <p className="mt-1 font-normal text-danger">Reason: {p.rejectionReason}</p>
                      )}
                    </td>
                    <td className="p-3 text-ink-secondary">{p.categoryId?.name || '—'}</td>
                    <td className="p-3 font-medium">{formatBdt(p.price, p.priceType)}</td>
                    <td className="p-3">
                      {p.availability}
                      {p.inventoryQuantity !== null && p.inventoryQuantity !== undefined
                        ? ` (${p.inventoryQuantity})`
                        : ''}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          p.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-800'
                            : p.status === 'pending_review'
                            ? 'bg-amber-50 text-amber-800'
                            : p.status === 'rejected'
                            ? 'bg-rose-50 text-rose-800'
                            : 'bg-surface-warm text-ink-secondary'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <Link
                        href={`/vendor/products/${p._id}/edit`}
                        className="font-semibold text-brand-primary hover:underline"
                      >
                        Edit
                      </Link>
                      {(p.status === 'draft' || p.status === 'rejected') && (
                        <button
                          type="button"
                          onClick={() => void submitForReview(p._id)}
                          className="font-semibold text-amber-700 hover:underline"
                        >
                          Submit
                        </button>
                      )}
                      {p.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() => setArchiveId(p._id)}
                          className="font-semibold text-danger hover:underline"
                        >
                          Archive
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(archiveId)}
        title="Archive Product Listing?"
        description="Archiving removes this product from public discovery. You can contact support if needed."
        confirmLabel="Archive Listing"
        onConfirm={() => void confirmArchive()}
        onCancel={() => setArchiveId(null)}
      />
    </PortalShell>
  );
}
