'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, MapPin, Search, User, X } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PaginationBar } from '@/components/PaginationBar';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';

type PendingConfirm =
  | {
      kind: 'single';
      decision: 'approve' | 'reject';
      productId: string;
      title: string;
      isRevision: boolean;
      isRenewal: boolean;
    }
  | {
      kind: 'bulk';
      decision: 'approve' | 'reject';
      items: { productId: string; approveRevision: boolean; approveRenewal: boolean }[];
    };

export default function AdminApprovalsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [busy, setBusy] = useState(false);

  const queueQuery = useQuery({
    queryKey: ['admin-moderation-queue', q, page],
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (q.trim()) sp.set('q', q.trim());
      return portalFetch<any[]>(`/moderation/queue?${sp.toString()}`);
    },
  });

  const items = queueQuery.data?.data || [];
  const meta = queueQuery.data?.meta || { page: 1, limit: 20, total: items.length, totalPages: 1 };

  // Clear stale selections when page or search changes
  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, q]);

  const allOnPageSelected = items.length > 0 && items.every((item) => selectedIds.has(item._id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((item) => item._id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setFeedback(null);
    setBusy(true);
    try {
      if (confirmState.kind === 'single') {
        await portalFetch(`/moderation/${confirmState.productId}/decision`, {
          method: 'POST',
          body: JSON.stringify({
            decision: confirmState.decision,
            approveRevision: confirmState.isRevision,
            approveRenewal: confirmState.isRenewal,
          }),
        });
        setFeedback({
          type: 'ok',
          text: confirmState.isRenewal
            ? confirmState.decision === 'approve'
              ? 'Listing renewed for the next 2 months.'
              : 'Renewal declined. The live listing will remain until its current expiry.'
            : confirmState.decision === 'approve'
            ? 'Listing approved and published.'
            : 'Listing rejected and permanently removed.',
        });
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(confirmState.productId);
          return next;
        });
      } else {
        const res = await portalFetch<{ processed: number; failed: any[] }>('/moderation/bulk-decision', {
          method: 'POST',
          body: JSON.stringify({
            decision: confirmState.decision,
            items: confirmState.items,
          }),
        });
        const count = res.data?.processed ?? confirmState.items.length;
        setFeedback({
          type: 'ok',
          text:
            confirmState.decision === 'approve'
              ? `${count} listing(s) approved and published.`
              : `${count} listing(s) rejected and permanently removed.`,
        });
        setSelectedIds(new Set());
      }
      setConfirmState(null);
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
      void qc.invalidateQueries({ queryKey: ['admin-products'] });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
      setConfirmState(null);
    } finally {
      setBusy(false);
    }
  };

  const openBulkConfirm = (decision: 'approve' | 'reject') => {
    const selectedItems = items
      .filter((item) => selectedIds.has(item._id))
      .map((item) => ({
        productId: item._id,
        approveRevision: Boolean(
          item.status === 'approved' && item.hasPendingRevision && item.pendingRevision
        ),
        approveRenewal: Boolean(item.status === 'approved' && item.pendingRenewal),
      }));
    if (selectedItems.length === 0) return;
    setConfirmState({ kind: 'bulk', decision, items: selectedItems });
  };

  const confirmTitle = confirmState
    ? confirmState.kind === 'single'
      ? confirmState.isRenewal
        ? confirmState.decision === 'approve'
          ? 'Approve renewal for 2 more months?'
          : 'Decline renewal request?'
        : confirmState.decision === 'approve'
        ? 'Approve this listing?'
        : 'Reject this listing?'
      : confirmState.decision === 'approve'
      ? `Approve ${confirmState.items.length} selected listings?`
      : `Reject ${confirmState.items.length} selected listings?`
    : '';

  const confirmDescription = confirmState
    ? confirmState.kind === 'single'
      ? confirmState.isRenewal
        ? confirmState.decision === 'approve'
          ? `"${confirmState.title}" will remain live on the marketplace for the next 2 months.`
          : `Renewal for "${confirmState.title}" will be declined. It will remain active until its existing 2-month limit expires.`
        : confirmState.decision === 'approve'
        ? `"${confirmState.title}" will be published live on the marketplace.`
        : `"${confirmState.title}" and its uploaded images will be permanently deleted.`
      : confirmState.decision === 'approve'
      ? `All ${confirmState.items.length} selected listings will be published/renewed live on the marketplace.`
      : `Selected new listings will be deleted. Any selected renewal requests will be declined without deleting active listings.`
    : '';

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-ink-primary">Listing Approval Queue</h1>
            <p className="text-xs text-ink-secondary">
              Select listings to bulk approve or reject, or click any row to inspect full details.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary">
            <Clock className="h-3.5 w-3.5 text-brand-primary" />
            {meta.total} awaiting review
          </span>
        </div>

        <div className="rounded border border-border bg-surface p-3.5 shadow-sm">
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
              className="min-h-[38px] w-full rounded border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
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
          <div className="overflow-hidden rounded border border-border bg-surface shadow-sm">
            {/* Bulk Selection & Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-warm px-4 py-2.5">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink-primary">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 rounded border-border accent-brand-primary"
                />
                <span>
                  {selectedIds.size > 0
                    ? `${selectedIds.size} selected`
                    : `Select all (${items.length})`}
                </span>
              </label>

              {selectedIds.size > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openBulkConfirm('approve')}
                    className="inline-flex items-center gap-1.5 rounded bg-brand-primary px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-brand-secondary disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve Selected ({selectedIds.size})
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openBulkConfirm('reject')}
                    className="inline-flex items-center gap-1.5 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-danger transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject Selected ({selectedIds.size})
                  </button>
                </div>
              )}
            </div>

            <div className="divide-y divide-border">
              {items.map((item) => {
                const isRevision =
                  item.status === 'approved' && item.hasPendingRevision && item.pendingRevision;
                const isRenewal = item.status === 'approved' && Boolean(item.pendingRenewal);
                const display = isRevision ? item.pendingRevision : item;
                const displayTitle = isRenewal ? `Review: ${display.title}` : display.title;
                const sellerName =
                  item.sellerInfo?.name || item.vendorId?.businessName || 'Community Seller';
                const sellerDistrict = item.locationDistrict || item.vendorId?.district || 'Dhaka';
                const thumbUrl = display.images?.[0]?.variants?.thumb || display.images?.[0]?.url;
                const priceLabel =
                  item.listingType === 'donate' || display.price === 0
                    ? 'Give for Free'
                    : formatBdt(display.price, display.priceType);
                const checked = selectedIds.has(item._id);

                const isUnseen = item.seenByAdmin !== true;
                return (
                  <div
                    key={item._id}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2.5 transition-colors hover:bg-surface-warm sm:gap-3 sm:px-4 ${
                      checked ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRow(item._id)}
                        aria-label={`Select ${display.title}`}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-brand-primary"
                      />

                      <Link
                        href={`/admin/approvals/${item._id}`}
                        className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5"
                      >
                        <img
                          src={resolveAssetUrl(thumbUrl)}
                          alt={display.title}
                          className="h-10 w-10 shrink-0 rounded border border-border bg-background object-cover sm:h-12 sm:w-12"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-bold text-ink-primary hover:text-brand-primary">
                              {displayTitle}
                            </span>
                            {isRenewal && (
                              <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                                Renewal
                              </span>
                            )}
                            {isUnseen && !isRenewal && (
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isRevision ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {isRevision ? 'Revision' : 'New'}
                              </span>
                            )}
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
                    </div>

                    {/* Right-side Tick & Cross action buttons */}
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setConfirmState({
                            kind: 'single',
                            decision: 'approve',
                            productId: item._id,
                            title: displayTitle,
                            isRevision: Boolean(isRevision),
                            isRenewal,
                          })
                        }
                        title={isRenewal ? 'Approve Renewal (+2 Months)' : 'Approve & Publish'}
                        aria-label={`Approve ${displayTitle}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white disabled:opacity-40"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setConfirmState({
                            kind: 'single',
                            decision: 'reject',
                            productId: item._id,
                            title: displayTitle,
                            isRevision: Boolean(isRevision),
                            isRenewal,
                          })
                        }
                        title={isRenewal ? 'Decline Renewal' : 'Reject Listing'}
                        aria-label={`Reject ${displayTitle}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-40"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <PaginationBar
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          totalPages={meta.totalPages}
          onPageChange={setPage}
        />

        <ConfirmDialog
          open={Boolean(confirmState)}
          title={confirmTitle}
          description={confirmDescription}
          confirmLabel="Yes"
          cancelLabel="No"
          tone={confirmState?.decision === 'approve' ? 'primary' : 'danger'}
          busy={busy}
          onCancel={() => {
            if (!busy) setConfirmState(null);
          }}
          onConfirm={() => void executeConfirm()}
        />
      </div>
    </PortalShell>
  );
}
