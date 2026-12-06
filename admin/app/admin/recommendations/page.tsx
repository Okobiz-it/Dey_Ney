'use client';

import { useEffect, useState } from 'react';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

export default function AdminRecommendationsPage() {
  const [config, setConfig] = useState<any>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    portalFetch('/recommendations/config').then((r) => setConfig(r.data)).catch(() => undefined);
  }, []);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await portalFetch('/recommendations/config', {
      method: 'PUT',
      body: JSON.stringify({
        signalWeights: config.signalWeights,
        rankingWeights: config.rankingWeights,
        decayHalfLifeDays: Number(config.decayHalfLifeDays),
        maxPerVendorInTop10: Number(config.maxPerVendorInTop10),
        minSignalsForPersonalization: Number(config.minSignalsForPersonalization),
      }),
    });
    setMsg('Recommendation engine configuration saved and audited.');
  };

  return (
    <PortalShell portalKind="admin">
      <div className="mx-auto max-w-4xl space-y-5">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">Recommendation Engine Configuration</h1>
          <p className="text-xs text-ink-secondary">
            Tune behavioral signal weights, hybrid ranking components, time decay half-life, and vendor diversity limits.
          </p>
        </div>

        {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}

        {!config ? (
          <p className="text-sm text-ink-secondary">Loading configuration...</p>
        ) : (
          <form onSubmit={saveConfig} className="space-y-6 rounded-xl border border-border bg-surface p-6 text-sm">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold">Decay Half-Life (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={config.decayHalfLifeDays}
                  onChange={(e) => setConfig({ ...config, decayHalfLifeDays: Number(e.target.value) })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Max Per Vendor in Top 10</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={config.maxPerVendorInTop10}
                  onChange={(e) => setConfig({ ...config, maxPerVendorInTop10: Number(e.target.value) })}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Min Signals for Personalization</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={config.minSignalsForPersonalization}
                  onChange={(e) =>
                    setConfig({ ...config, minSignalsForPersonalization: Number(e.target.value) })
                  }
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Hybrid Ranking Weights (0.0 – 1.0)
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {Object.entries(config.rankingWeights || {}).map(([k, v]) => (
                  <div key={k}>
                    <label className="block text-xs font-medium">{k}</label>
                    <input
                      type="number"
                      step="0.05"
                      min={0}
                      max={1}
                      value={Number(v)}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          rankingWeights: { ...config.rankingWeights, [k]: Number(e.target.value) },
                        })
                      }
                      className="mt-1 min-h-[36px] w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Behavioral Signal Weights
              </h2>
              <div className="grid gap-3 sm:grid-cols-4">
                {Object.entries(config.signalWeights || {}).map(([k, v]) => (
                  <div key={k}>
                    <label className="block text-xs font-medium">{k}</label>
                    <input
                      type="number"
                      step="0.25"
                      value={Number(v)}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          signalWeights: { ...config.signalWeights, [k]: Number(e.target.value) },
                        })
                      }
                      className="mt-1 min-h-[36px] w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="rounded-lg bg-brand-primary px-5 py-2.5 text-xs font-semibold text-white"
            >
              Save Recommendation Settings
            </button>
          </form>
        )}
      </div>
    </PortalShell>
  );
}
