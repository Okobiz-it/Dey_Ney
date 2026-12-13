'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { portalFetch } from '@/lib/api';

export default function AdminVendorsPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['admin-vendors', statusFilter, q],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (statusFilter) sp.set('status', statusFilter);
      if (q) sp.set('q', q);
      return portalFetch<any[]>(`/vendors?${sp.toString()}`).then((r) => r.data);
    },
  });

  const setVendorStatus = async (id: string, status: string, isPopular?: boolean) => {
    setMsg(null);
    await portalFetch(`/vendors/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(isPopular !== undefined ? { isPopular } : {}) }),
    });
    setMsg(`Vendor updated to ${status}.`);
    void qc.invalidateQueries({ queryKey: ['admin-vendors'] });
  };

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-ink-primary">Vendor Accounts</h1>

        <div className="flex flex-wrap gap-3 rounded border border-border bg-surface p-3.5 text-sm">
          <input
            type="search"
            placeholder="Search vendor name, email, district..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-[38px] flex-1 min-w-[200px] rounded border border-border bg-background px-3"
          />
          <ScrollableSelect
            value={statusFilter}
            onValueChange={setStatusFilter}
            className="w-40"
            buttonClassName="min-h-[38px] bg-background text-sm"
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'rejected', label: 'Rejected' },
            ]}
          />
        </div>

        {msg && <div className="rounded bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}

        <div className="portal-table-wrap rounded border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Business Name</th>
                <th scope="col" className="p-3">Contact</th>
                <th scope="col" className="p-3">District</th>
                <th scope="col" className="p-3">Products</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data || []).map((v) => (
                <tr key={v._id}>
                  <td className="p-3 font-semibold text-ink-primary">
                    {v.businessName}
                    {v.isPopular && (
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900">
                        Popular
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {v.contactPerson}
                    <br />
                    <span className="text-ink-secondary">{v.email} &middot; {v.phone}</span>
                  </td>
                  <td className="p-3">{v.district}</td>
                  <td className="p-3">{v.approvedProductCount ?? 0}</td>
                  <td className="p-3 capitalize font-medium">{v.status}</td>
                  <td className="p-3 text-right space-x-2">
                    {v.status !== 'active' && (
                      <button
                        type="button"
                        onClick={() => void setVendorStatus(v._id, 'active')}
                        className="font-semibold text-success hover:underline"
                      >
                        Activate
                      </button>
                    )}
                    {v.status !== 'suspended' && (
                      <button
                        type="button"
                        onClick={() => void setVendorStatus(v._id, 'suspended')}
                        className="font-semibold text-danger hover:underline"
                      >
                        Suspend
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void setVendorStatus(v._id, v.status, !v.isPopular)}
                      className="font-semibold text-brand-primary hover:underline"
                    >
                      {v.isPopular ? 'Unmark Popular' : 'Mark Popular'}
                    </button>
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
