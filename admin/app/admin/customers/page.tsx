'use client';

import { useQuery } from '@tanstack/react-query';
import { MessageSquare, ShieldOff, Users } from 'lucide-react';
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
          <h1 className="text-xl font-bold text-ink-primary">Customer Visitors &amp; Inquiry Contacts</h1>
          <p className="text-xs text-ink-secondary">
            Visitors browse without accounts. Summaries below reflect anonymous visitor sessions and inquiry contacts.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-ink-secondary">Anonymous Visitors</p>
              <Users className="h-4 w-4 text-brand-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary">
              {summary?.totalAnonymousVisitors ?? 0}
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-ink-secondary">Tracking Opt-Outs</p>
              <ShieldOff className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary">
              {summary?.optedOutVisitors ?? 0}
            </p>
          </div>
          <div className="rounded border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-ink-secondary">Inquiring Visitors</p>
              <MessageSquare className="h-4 w-4 text-brand-primary" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary">
              {summary?.inquiringVisitors ?? 0}
            </p>
          </div>
        </div>

        <div className="portal-table-wrap rounded border border-border bg-surface shadow-sm">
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
                  <tr key={r._id} className="hover:bg-surface-warm">
                    <td className="p-3 font-semibold text-ink-primary">{r.latestName}</td>
                    <td className="p-3">{r.latestPhone || '—'}</td>
                    <td className="p-3">{r.latestEmail || '—'}</td>
                    <td className="p-3 font-bold tabular-nums">{r.inquiryCount}</td>
                    <td className="p-3 text-ink-secondary">
                      {new Date(r.lastInquiryAt).toLocaleString('en-BD')}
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
