'use client';

import { useQuery } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

export default function AdminAuditLogsPage() {
  const { data } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => portalFetch<any[]>('/analytics/audit-logs').then((r) => r.data),
  });

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-ink-primary">Administrative Audit Logs</h1>
        <div className="portal-table-wrap rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Timestamp</th>
                <th scope="col" className="p-3">Actor</th>
                <th scope="col" className="p-3">Action</th>
                <th scope="col" className="p-3">Target</th>
                <th scope="col" className="p-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(data || []).map((log) => (
                <tr key={log._id}>
                  <td className="p-3 text-ink-secondary">{new Date(log.createdAt).toLocaleString('en-BD')}</td>
                  <td className="p-3 font-medium">
                    {log.actorId?.name || log.actorRole} ({log.actorRole})
                  </td>
                  <td className="p-3 font-semibold text-brand-primary">{log.action}</td>
                  <td className="p-3">
                    {log.targetType} {log.targetId ? `#${String(log.targetId).slice(-6)}` : ''}
                  </td>
                  <td className="p-3 max-w-xs truncate text-ink-secondary">
                    {log.details ? JSON.stringify(log.details) : '—'}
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
