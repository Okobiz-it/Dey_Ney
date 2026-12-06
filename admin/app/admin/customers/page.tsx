'use client';

import { useQuery } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

export default function AdminCustomersPage() {
  const { data } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: () => portalFetch<any>('/analytics/customers').then((r) => r.data),
  });

  const summary = data?.summary;
  const rows = data?.inquiryCustomers || [];

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">Anonymous Visitors &amp; Inquiry Contacts</h1>
          <p className="text-xs text-ink-secondary">
            Customers do not create accounts. Summaries below reflect anonymous visitor sessions and voluntary inquiry submissions.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-ink-secondary">Anonymous Visitors</p>
            <p className="mt-1 text-2xl font-bold">{summary?.totalAnonymousVisitors ?? 0}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-ink-secondary">Tracking Opt-Outs</p>
            <p className="mt-1 text-2xl font-bold">{summary?.optedOutVisitors ?? 0}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-xs text-ink-secondary">Inquiring Visitors</p>
            <p className="mt-1 text-2xl font-bold">{summary?.inquiringVisitors ?? 0}</p>
          </div>
        </div>

        <div className="portal-table-wrap rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Contact Name</th>
                <th scope="col" className="p-3">Phone</th>
                <th scope="col" className="p-3">Email</th>
                <th scope="col" className="p-3">Inquiries</th>
                <th scope="col" className="p-3">Last Inquiry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-ink-secondary">
                    No customer inquiries submitted yet.
                  </td>
                </tr>
              ) : (
                rows.map((r: any) => (
                  <tr key={r._id}>
                    <td className="p-3 font-semibold">{r.latestName}</td>
                    <td className="p-3">{r.latestPhone || '—'}</td>
                    <td className="p-3">{r.latestEmail || '—'}</td>
                    <td className="p-3">{r.inquiryCount}</td>
                    <td className="p-3">{new Date(r.lastInquiryAt).toLocaleString('en-BD')}</td>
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
