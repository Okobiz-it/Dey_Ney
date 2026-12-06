'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Eye, Phone, User } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';

export default function AdminApprovalsPage() {
  const qc = useQueryClient();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['admin-moderation-queue'],
    queryFn: () => portalFetch<any[]>('/moderation/queue').then((r) => r.data),
  });

  const decide = async (
    productId: string,
    decision: 'approve' | 'reject' | 'suspend',
    approveRevision = false
  ) => {
    setFeedback(null);
    try {
      await portalFetch(`/moderation/${productId}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reason: reasons[productId] || undefined,
          approveRevision,
        }),
      });
      setFeedback(
        decision === 'approve'
          ? 'Listing approved and published! It will automatically expire after 2 months.'
          : `Listing ${decision}ed successfully.`
      );
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  const items = queueQuery.data || [];

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">Listing Approval &amp; Moderation Queue</h1>
          <p className="text-xs text-ink-secondary">
            Review community seller submissions in detail before approving. Approved seller listings stay live automatically for 2 months.
          </p>
        </div>

        {feedback && (
          <div role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
            {feedback}
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
            Moderation queue is clear. All submitted listings have been reviewed.
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const isRevision =
                item.status === 'approved' && item.hasPendingRevision && item.pendingRevision;
              const display = isRevision ? item.pendingRevision : item;
              const sellerName =
                item.sellerInfo?.name || item.vendorId?.businessName || 'Community Seller';
              const sellerPhone = item.sellerInfo?.mobile;
              const sellerDistrict = item.locationDistrict || item.vendorId?.district || 'Dhaka';

              return (
                <article key={item._id} className="rounded border border-border bg-surface p-5 shadow-sm">
                  <div className="flex flex-col gap-4 md:flex-row">
                    {display.images?.[0]?.url && (
                      <img
                        src={resolveAssetUrl(display.images[0].url)}
                        alt={display.title}
                        className="h-32 w-40 shrink-0 rounded border border-border object-cover"
                      />
                    )}
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-2.5 py-0.5 text-[11px] font-semibold ${
                              isRevision ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {isRevision ? 'Edited Revision Review' : 'New Submission'}
                          </span>
                          {item.condition && (
                            <span className="rounded border border-border bg-surface-warm px-2 py-0.5 text-[11px] font-medium capitalize text-ink-primary">
                              Condition: {String(item.condition).replace('_', ' ')}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded border border-border bg-surface-warm px-2 py-0.5 text-[11px] text-ink-secondary">
                            <Clock className="h-3 w-3 text-brand-primary" />
                            2-month active window on approval
                          </span>
                        </div>

                        <Link
                          href={`/admin/approvals/${item._id}`}
                          className="inline-flex items-center gap-1.5 rounded border border-brand-primary bg-surface px-3 py-1.5 text-xs font-bold text-brand-primary hover:bg-emerald-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Full Details
                        </Link>
                      </div>

                      <h2 className="text-base font-bold text-ink-primary">{display.title}</h2>
                      <p className="text-xs text-ink-secondary">{display.shortDescription}</p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                        <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
                          <User className="h-3.5 w-3.5 text-brand-primary" />
                          {sellerName} ({sellerDistrict})
                        </span>
                        {sellerPhone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-brand-primary" />
                            {sellerPhone}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-bold text-brand-primary">
                        {item.listingType === 'donate' || display.price === 0
                          ? 'Give for Free'
                          : formatBdt(display.price, display.priceType)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      placeholder="Moderation note / rejection reason (required if rejecting)"
                      value={reasons[item._id] || ''}
                      onChange={(e) => setReasons({ ...reasons, [item._id]: e.target.value })}
                      className="min-h-[38px] flex-1 rounded border border-border bg-background px-3 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void decide(item._id, 'approve', Boolean(isRevision))}
                        className="rounded bg-success px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                      >
                        {isRevision ? 'Approve Revision' : 'Approve & List'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void decide(item._id, 'reject', Boolean(isRevision))}
                        className="rounded bg-danger px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
