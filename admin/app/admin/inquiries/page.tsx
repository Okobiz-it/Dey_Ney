'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

const INQ_BADGE: Record<string, string> = {
  new: 'bg-amber-50 text-amber-800 border-amber-200',
  replied: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  closed: 'bg-surface-warm text-ink-secondary border-border',
  spam: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function AdminInquiriesPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-inquiries', status],
    queryFn: () =>
      portalFetch<any[]>(`/inquiries${status ? `?status=${status}` : ''}`).then((r) => r.data),
  });

  const markStatus = async (id: string, nextStatus: 'replied' | 'closed' | 'spam') => {
    await portalFetch(`/inquiries/${id}/reply`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    void qc.invalidateQueries({ queryKey: ['admin-inquiries'] });
  };

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink-primary">Customer Inquiries</h1>
            <p className="text-xs text-ink-secondary">
              Review buyer callback requests and direct product inquiries.
            </p>
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-h-[38px] rounded border border-border bg-surface px-3 text-xs font-medium"
          >
            <option value="">All Statuses</option>
            <option value="new">New</option>
            <option value="replied">Replied</option>
            <option value="closed">Closed</option>
            <option value="spam">Spam</option>
          </select>
        </div>

        <div className="portal-table-wrap rounded border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Customer</th>
                <th scope="col" className="p-3">Product</th>
                <th scope="col" className="p-3">Seller / Owner</th>
                <th scope="col" className="p-3">Message</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {!(data || []).length ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-ink-secondary">
                    No customer inquiries matching this filter.
                  </td>
                </tr>
              ) : (
                (data || []).map((inq) => (
                  <tr key={inq._id} className="hover:bg-surface-warm">
                    <td className="p-3">
                      <strong className="text-ink-primary">{inq.customerName}</strong>
                      <br />
                      <span className="text-ink-secondary">{inq.customerPhone || inq.customerEmail}</span>
                    </td>
                    <td className="p-3 font-medium text-ink-primary">{inq.productTitleSnapshot}</td>
                    <td className="p-3 text-ink-secondary">
                      {inq.ownershipType === 'admin'
                        ? 'DeyNey Official'
                        : inq.vendorId?.businessName || 'Community Seller'}
                    </td>
                    <td className="p-3 max-w-xs truncate text-ink-secondary">{inq.message}</td>
                    <td className="p-3">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          INQ_BADGE[inq.status] || 'border-border bg-surface-warm text-ink-secondary'
                        }`}
                      >
                        {inq.status}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => void markStatus(inq._id, 'closed')}
                        className="font-semibold text-brand-primary hover:underline"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        onClick={() => void markStatus(inq._id, 'spam')}
                        className="font-semibold text-danger hover:underline"
                      >
                        Mark Spam
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PortalShell>
  );
}
