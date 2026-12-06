'use client';

import { useEffect, useState } from 'react';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<any>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    portalFetch('/analytics/settings').then((r) => setSettings(r.data)).catch(() => undefined);
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await portalFetch('/analytics/settings', {
      method: 'PUT',
      body: JSON.stringify({
        siteName: settings.siteName,
        siteTagline: settings.siteTagline,
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        requireVendorEmailVerification: settings.requireVendorEmailVerification,
        autoApproveVendors: settings.autoApproveVendors,
        allowVendorCourierDispatch: settings.allowVendorCourierDispatch,
        behaviorRetentionDays: Number(settings.behaviorRetentionDays),
      }),
    });
    setMsg('Marketplace settings updated.');
  };

  return (
    <PortalShell portalKind="admin">
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-xl font-bold text-ink-primary">Marketplace Settings</h1>
        {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}
        {!settings ? (
          <p className="text-sm text-ink-secondary">Loading...</p>
        ) : (
          <form onSubmit={save} className="space-y-4 rounded-xl border border-border bg-surface p-6 text-sm">
            <div>
              <label className="block text-xs font-semibold">Marketplace Name</label>
              <input
                value={settings.siteName || ''}
                onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">Tagline</label>
              <input
                value={settings.siteTagline || ''}
                onChange={(e) => setSettings({ ...settings, siteTagline: e.target.value })}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Support Email</label>
                <input
                  value={settings.supportEmail || ''}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Behavior Retention (Days)</label>
                <input
                  type="number"
                  min={7}
                  max={365}
                  value={settings.behaviorRetentionDays || 90}
                  onChange={(e) => setSettings({ ...settings, behaviorRetentionDays: Number(e.target.value) })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={Boolean(settings.autoApproveVendors)}
                onChange={(e) => setSettings({ ...settings, autoApproveVendors: e.target.checked })}
                className="h-4 w-4 accent-brand-primary"
              />
              Auto-approve new vendor registrations (disabled by default for safety)
            </label>
            <button type="submit" className="rounded-lg bg-brand-primary px-5 py-2 text-xs font-semibold text-white">
              Save Settings
            </button>
          </form>
        )}
      </div>
    </PortalShell>
  );
}
