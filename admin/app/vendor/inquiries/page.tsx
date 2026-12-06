'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

export default function VendorInquiriesPage() {
  const qc = useQueryClient();
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const { data } = useQuery({
    queryKey: ['vendor-inquiries'],
    queryFn: () => portalFetch<any[]>('/inquiries').then((r) => r.data),
  });

  const submitReply = async (id: string, status: 'replied' | 'closed' | 'spam') => {
    await portalFetch(`/inquiries/${id}/reply`, {
      method: 'PATCH',
      body: JSON.stringify({ status, vendorReply: replyText || undefined }),
    });
    setReplyTarget(null);
    setReplyText('');
    void qc.invalidateQueries({ queryKey: ['vendor-inquiries'] });
  };

  return (
    <PortalShell portalKind="vendor">
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-ink-primary">Customer Inquiries</h1>
        <div className="space-y-3">
          {!data?.length ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-secondary">
              No inquiries received yet.
            </div>
          ) : (
            data.map((inq) => (
              <div key={inq._id} className="rounded-xl border border-border bg-surface p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-ink-primary">{inq.customerName}</p>
                    <p className="text-xs text-ink-secondary">
                      Product: <strong>{inq.productTitleSnapshot}</strong> &middot;{' '}
                      {inq.customerPhone || inq.customerEmail}
                    </p>
                  </div>
                  <span className="rounded-full bg-surface-warm px-2.5 py-0.5 text-xs font-semibold capitalize">
                    {inq.status}
                  </span>
                </div>
                <p className="mt-2.5 whitespace-pre-line text-ink-primary">{inq.message}</p>
                {inq.vendorReply && (
                  <div className="mt-2.5 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-900">
                    <strong>Your Note:</strong> {inq.vendorReply}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTarget(inq._id);
                      setReplyText(inq.vendorReply || '');
                    }}
                    className="rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Record Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => void submitReply(inq._id, 'closed')}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium"
                  >
                    Mark Closed
                  </button>
                </div>

                {replyTarget === inq._id && (
                  <div className="mt-3 space-y-2 border-t border-border pt-3">
                    <textarea
                      rows={2}
                      placeholder="Write follow-up notes or reply..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void submitReply(inq._id, 'replied')}
                      className="rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Save Reply
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </PortalShell>
  );
}
