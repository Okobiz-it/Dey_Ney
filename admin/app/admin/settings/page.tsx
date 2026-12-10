'use client';

import { useEffect, useState } from 'react';
import { Globe, MapPin, Save, ShieldCheck } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { BD_DIVISION_NAMES, BD_DIVISIONS, portalFetch } from '@/lib/api';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<any>(null);
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = () => {
    setLoadingSettings(true);
    setErr(null);
    portalFetch('/analytics/settings')
      .then((r) => {
        setSettings(r.data);
        setInitialSnapshot(JSON.stringify(r.data));
      })
      .catch((error) => {
        setErr((error as Error).message || 'Failed to load marketplace settings.');
      })
      .finally(() => setLoadingSettings(false));
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const hasChanges = Boolean(settings) && JSON.stringify(settings) !== initialSnapshot;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges || saving) return;
    setMsg(null);
    setErr(null);
    setSaving(true);
    try {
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
          defaultDivision: settings.defaultDivision || 'Dhaka',
          defaultDistrict: settings.defaultDistrict || 'Dhaka',
          defaultStreetAddress: settings.defaultStreetAddress || '',
        }),
      });
      setInitialSnapshot(JSON.stringify(settings));
      setMsg('Marketplace settings and default admin location updated.');
    } catch (error) {
      setErr((error as Error).message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const selectedDivision = settings?.defaultDivision || 'Dhaka';
  const districtOptions = BD_DIVISIONS[selectedDivision] || BD_DIVISIONS.Dhaka;

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-6">
        <div className="rounded-xl border border-border bg-surface px-6 py-4 shadow-sm">
          <h1 className="text-xl font-bold text-ink-primary">Marketplace Settings</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Configure DeyNey storefront branding, default admin product location, and retention policies.
          </p>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 shadow-sm">
            {msg}
          </div>
        )}

        {err && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800 shadow-sm">
            <span>{err}</span>
            {!settings && (
              <button
                type="button"
                onClick={loadSettings}
                className="rounded border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-900 hover:bg-rose-100"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {loadingSettings || !settings ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-sm text-ink-secondary shadow-sm">
            {loadingSettings ? 'Loading settings...' : 'Unable to load settings.'}
          </div>
        ) : (
          <form onSubmit={save} className="grid gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-7">
              <section className="space-y-4 rounded-xl border border-border bg-surface p-6 shadow-sm">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <Globe className="h-4 w-4 text-brand-primary" />
                  <h2 className="text-sm font-bold text-ink-primary">Brand &amp; Storefront Identity</h2>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-primary">Marketplace Name</label>
                  <input
                    value={settings.siteName || ''}
                    onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-primary">Tagline</label>
                  <input
                    value={settings.siteTagline || ''}
                    onChange={(e) => setSettings({ ...settings, siteTagline: e.target.value })}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink-primary">Support Email</label>
                    <input
                      value={settings.supportEmail || ''}
                      onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-primary">Support Phone</label>
                    <input
                      value={settings.supportPhone || ''}
                      onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* Default Admin Product Location */}
              <section className="space-y-4 rounded-xl border border-border bg-surface p-6 shadow-sm">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <MapPin className="h-4 w-4 text-brand-primary" />
                  <div>
                    <h2 className="text-sm font-bold text-ink-primary">Default Admin Location</h2>
                    <p className="text-[11px] text-ink-secondary">
                      Auto-filled whenever you create a new DeyNey Official product.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink-primary">Default Division</label>
                    <ScrollableSelect
                      value={selectedDivision}
                      onValueChange={(nextDiv) => {
                        const firstDist = (BD_DIVISIONS[nextDiv] || ['Dhaka'])[0];
                        setSettings({
                          ...settings,
                          defaultDivision: nextDiv,
                          defaultDistrict: firstDist,
                        });
                      }}
                      options={BD_DIVISION_NAMES.map((div) => ({ value: div, label: div }))}
                      className="mt-1.5"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink-primary">Default District</label>
                    <ScrollableSelect
                      value={settings.defaultDistrict || districtOptions[0]}
                      onValueChange={(val) => setSettings({ ...settings, defaultDistrict: val })}
                      options={districtOptions.map((d) => ({ value: d, label: d }))}
                      className="mt-1.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-primary">
                    Default Street Address
                  </label>
                  <input
                    placeholder="e.g. House 12, Road 4, Dhanmondi"
                    value={settings.defaultStreetAddress || ''}
                    onChange={(e) => setSettings({ ...settings, defaultStreetAddress: e.target.value })}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </section>
            </div>

            <section className="flex flex-col justify-between space-y-5 rounded-xl border border-border bg-surface p-6 shadow-sm xl:col-span-5 xl:self-start">
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <ShieldCheck className="h-4 w-4 text-brand-primary" />
                  <h2 className="text-sm font-bold text-ink-primary">Moderation &amp; Retention</h2>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-primary">
                    Behavior Retention (Days)
                  </label>
                  <input
                    type="number"
                    min={7}
                    max={365}
                    value={settings.behaviorRetentionDays || 90}
                    onChange={(e) =>
                      setSettings({ ...settings, behaviorRetentionDays: Number(e.target.value) })
                    }
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-lg border border-border bg-background p-3.5 text-xs">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.autoApproveVendors)}
                    onChange={(e) => setSettings({ ...settings, autoApproveVendors: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-brand-primary"
                  />
                  <span className="leading-relaxed text-ink-primary">
                    Auto-approve new seller submissions (disabled by default so admin reviews every listing)
                  </span>
                </label>
              </div>

              <div className="border-t border-border pt-4">
                <button
                  type="submit"
                  disabled={saving || !hasChanges}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving Settings...' : 'Save Settings'}
                </button>
              </div>
            </section>
          </form>
        )}
      </div>
    </PortalShell>
  );
}
