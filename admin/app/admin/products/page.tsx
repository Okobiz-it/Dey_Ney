'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Pencil, Plus, RotateCcw, Search, Star, Trash2 } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PaginationBar } from '@/components/PaginationBar';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';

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
  const [status, setStatus] = useState('approved');
  const [ownership, setOwnership] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const productsQuery = useQuery({
    queryKey: ['admin-products', q, status, ownership, page],
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (q) sp.set('q', q);
      if (status) sp.set('status', status);
      if (ownership) sp.set('ownershipType', ownership);
      return portalFetch<any[]>(`/products/admin?${sp.toString()}`);
    },
  });

  const data = productsQuery.data?.data || [];
  const meta = productsQuery.data?.meta || { page: 1, limit: 20, total: data.length, totalPages: 1 };

  const updateStatus = async (id: string, nextStatus: string) => {
    await portalFetch(`/products/admin/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    void qc.invalidateQueries({ queryKey: ['admin-products'] });
  };

  const toggleFeatured = async (id: string, currentFeatured: boolean) => {
    await portalFetch(`/products/admin/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isFeatured: !currentFeatured }),
    });
    void qc.invalidateQueries({ queryKey: ['admin-products'] });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await portalFetch(`/products/admin/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    void qc.invalidateQueries({ queryKey: ['admin-products'] });
  };

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink-primary">Marketplace Products</h1>
            <p className="text-xs text-ink-secondary">
              Inspect, unlist, or delete community seller listings and official DeyNey products.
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
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="min-h-[38px] w-full rounded border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
          <ScrollableSelect
            value={ownership}
            onValueChange={(val) => {
              setOwnership(val);
              setPage(1);
            }}
            className="w-44"
            buttonClassName="min-h-[38px] bg-background text-xs font-medium"
            options={[
              { value: '', label: 'All Owners' },
              { value: 'vendor', label: 'Community Sellers' },
              { value: 'admin', label: 'DeyNey Official' },
            ]}
          />
          <ScrollableSelect
            value={status}
            onValueChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
            className="w-44"
            buttonClassName="min-h-[38px] bg-background text-xs font-medium"
            options={[
              { value: 'approved', label: 'Approved' },
              { value: '', label: 'All Statuses' },
              { value: 'draft', label: 'Draft' },
              { value: 'pending_review', label: 'Pending Review' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'suspended', label: 'Unlisted' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
        </div>

        <div className="portal-table-wrap rounded border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Product</th>
                <th scope="col" className="p-3">Seller / Type</th>
                <th scope="col" className="p-3">Category</th>
                <th scope="col" className="p-3">Price</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-center">Featured</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data || []).map((p) => {
                const thumbUrl = p.images?.[0]?.variants?.thumb || p.images?.[0]?.url;
                const isAdminProduct = p.ownershipType === 'admin';
                const sellerName = isAdminProduct
                  ? 'DeyNey Official'
                  : p.sellerInfo?.name || p.vendorId?.businessName || 'Community Seller';

                return (
                  <tr key={p._id} className="transition-colors hover:bg-surface-warm">
                    {/* Beautified Product Column */}
                    <td className="p-3">
                      <Link
                        href={`/admin/products/${p._id}`}
                        className="group flex items-center gap-3"
                      >
                        <img
                          src={resolveAssetUrl(thumbUrl)}
                          alt={p.title}
                          className="h-11 w-11 shrink-0 rounded border border-border bg-background object-cover"
                        />
                        <div className="min-w-0">
                          <p className="max-w-[260px] truncate font-bold text-ink-primary group-hover:text-brand-primary">
                            {p.title}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-secondary">
                            {p.condition && (
                              <span className="rounded border border-border bg-background px-1.5 py-0.2 capitalize">
                                {String(p.condition).replace('_', ' ')}
                              </span>
                            )}
                            {p.locationDistrict && <span>{p.locationDistrict}</span>}
                          </div>
                        </div>
                      </Link>
                    </td>

                    {/* Identical Seller/Type structure with clear Official vs Community distinction */}
                    <td className="p-3">
                      {isAdminProduct ? (
                        <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 font-bold text-brand-primary">
                          <img
                            src="/images/dnm-badge.png"
                            alt="DeyNey Official"
                            className="h-3.5 w-auto object-contain"
                          />
                          DeyNey Official
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded border border-border bg-background px-2 py-1 font-medium text-ink-primary">
                          {sellerName}
                        </span>
                      )}
                    </td>

                    <td className="p-3 text-ink-secondary">{p.categoryId?.name || '—'}</td>

                    <td className="p-3 font-bold tabular-nums text-brand-primary">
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
                        {p.status === 'suspended' ? 'Unlisted' : String(p.status).replace('_', ' ')}
                      </span>
                    </td>

                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => void toggleFeatured(p._id, Boolean(p.isFeatured))}
                        title={p.isFeatured ? 'Remove from featured products' : 'Feature this product on homepage'}
                        className={`inline-flex w-[96px] items-center justify-center gap-1 rounded border px-2.5 py-1.5 font-semibold transition-colors ${
                          p.isFeatured
                            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'border-border bg-background text-ink-secondary hover:border-amber-300 hover:text-amber-700'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${p.isFeatured ? 'fill-amber-500 text-amber-500' : ''}`} />
                        {p.isFeatured ? 'Featured' : 'Feature'}
                      </button>
                    </td>

                    <td className="p-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {isAdminProduct && (
                          <Link
                            href={`/admin/products/${p._id}/edit`}
                            title="Edit official product & inventory"
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-brand-primary hover:bg-emerald-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Link>
                        )}
                        <Link
                          href={`/admin/products/${p._id}`}
                          title="View Details"
                          className="inline-flex items-center gap-1 rounded border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary hover:border-brand-primary hover:text-brand-primary"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Link>
                        {p.status !== 'suspended' ? (
                          <button
                            type="button"
                            onClick={() => void updateStatus(p._id, 'suspended')}
                            title="Unlist product from public marketplace"
                            className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                            Unlist
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void updateStatus(p._id, 'approved')}
                            title="Relist product"
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Relist
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: p._id, title: p.title })}
                          title="Delete product permanently"
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-danger hover:bg-rose-600 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          totalPages={meta.totalPages}
          onPageChange={setPage}
        />

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Product Permanently?"
          description={`Are you sure you want to permanently delete "${deleteTarget?.title || ''}"? Seller contact profiles will still be preserved.`}
          confirmLabel="Delete Product"
          tone="danger"
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </PortalShell>
  );
}
