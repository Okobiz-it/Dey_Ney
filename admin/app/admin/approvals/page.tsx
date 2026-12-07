'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, MapPin, Search, User, X } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { PaginationBar } from '@/components/PaginationBar';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';

export default function AdminApprovalsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ id: string; title: string; isRevision: boolean } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['admin-moderation-queue', q, page],
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (q.trim()) sp.set('q', q.trim());
      return portalFetch<any[]>(`/moderation/queue?${sp.toString()}`);
    },
  });

  const decide = async (
    productId: string,
    decision: 'approve' | 'reject',
    approveRevision = false,
    reason?: string
  ) => {
    setFeedback(null);
    setBusyId(productId);
    try {
      await portalFetch(`/moderation/${productId}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reason: reason || undefined,
          approveRevision,
        }),
      });
      setFeedback({
        type: 'ok',
        text:
          decision === 'approve'
            ? 'Listing approved and published (active for 2 months).'
            : 'Listing rejected.',
      });
      setRejectTarget(null);
      setRejectReason('');
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  const items = queueQuery.data?.data || [];
  const meta = queueQuery.data?.meta || { page: 1, limit: 20, total: items.length, totalPages: 1 };

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-ink-primary">Listing Approval Queue</h1>
            <p className="text-xs text-ink-secondary">
              Click any row to inspect full product &amp; seller details, or approve/reject directly.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary">
            <Clock className="h-3.5 w-3.5 text-brand-primary" />
            {meta.total} awaiting review
          </span>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              placeholder="Search pending listings by product title, seller name, mobile, or district..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="min-h-[38px] w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded border p-3 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary shadow-sm">
            Moderation queue is clear. All submitted listings have been reviewed.
          </div>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded border border-border bg-surface shadow-sm">
            {items.map((item) => {
              const isRevision =
                item.status === 'approved' && item.hasPendingRevision && item.pendingRevision;
              const display = isRevision ? item.pendingRevision : item;
              const sellerName =
                item.sellerInfo?.name || item.vendorId?.businessName || 'Community Seller';
              const sellerDistrict = item.locationDistrict || item.vendorId?.district || 'Dhaka';
              const thumbUrl = display.images?.[0]?.variants?.thumb || display.images?.[0]?.url;
              const priceLabel =
                item.listingType === 'donate' || display.price === 0
                  ? 'Give for Free'
                  : formatBdt(display.price, display.priceType);

              return (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-warm"
                >
                  <Link
                    href={`/admin/approvals/${item._id}`}
                    className="flex min-w-0 flex-1 items-center gap-3.5"
                  >
                    <img
                      src={resolveAssetUrl(thumbUrl)}
                      alt={display.title}
                      className="h-12 w-12 shrink-0 rounded border border-border bg-background object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-ink-primary hover:text-brand-primary">
                          {display.title}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            isRevision ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isRevision ? 'Revision' : 'New'}
                        </span>
                        {item.condition && (
                          <span className="hidden shrink-0 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium capitalize text-ink-secondary sm:inline-block">
                            {String(item.condition).replace('_', ' ')}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-secondary">
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3 text-brand-primary" />
                          {sellerName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-accent" />
                          {sellerDistrict}
                        </span>
                        <span className="font-bold tabular-nums text-brand-primary">{priceLabel}</span>
                      </div>
                    </div>
                  </Link>

                  {/* Right-side Tick & Cross action buttons */}
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === item._id}
                      onClick={() => void decide(item._id, 'approve', Boolean(isRevision))}
                      title="Approve & Publish"
                      aria-label={`Approve ${display.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white disabled:opacity-40"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item._id}
                      onClick={() => {
                        setRejectTarget({
                          id: item._id,
                          title: display.title,
                          isRevision: Boolean(isRevision),
                        });
                        setRejectReason('');
                      }}
                      title="Reject Listing"
                      aria-label={`Reject ${display.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-40"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <PaginationBar
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          totalPages={meta.totalPages}
          onPageChange={setPage}
        />

        {/* Lightweight Rejection Reason Modal */}
        {rejectTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Reject listing"
          >
            <div className="w-full max-w-md rounded border border-border bg-surface p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <h2 className="text-sm font-bold text-ink-primary">Reject Listing</h2>
                <button type="button" onClick={() => setRejectTarget(null)} aria-label="Close">
                  <X className="h-4 w-4 text-ink-secondary" />
                </button>
              </div>
              <p className="text-xs text-ink-secondary">
                Provide a brief rejection reason for <strong>{rejectTarget.title}</strong>:
              </p>
              <textarea
                rows={3}
                required
                placeholder="e.g. Blurry photos, incomplete details, or prohibited item..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded border border-border bg-background p-2.5 text-xs focus:border-brand-primary focus:outline-none"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded border border-border px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-surface-warm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={rejectReason.trim().length < 5 || busyId === rejectTarget.id}
                  onClick={() =>
                    void decide(
                      rejectTarget.id,
                      'reject',
                      rejectTarget.isRevision,
                      rejectReason.trim()
                    )
                  }
                  className="rounded bg-danger px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
                >
                  Confirm Reject
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
