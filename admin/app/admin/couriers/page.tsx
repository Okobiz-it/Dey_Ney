'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, RefreshCw, Truck } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { BD_DISTRICTS, portalFetch } from '@/lib/api';

interface ProviderStatus {
  configured: boolean;
  baseUrl: string;
  requiredEnv: string[];
}

export default function AdminCouriersPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    provider: 'auto' as 'auto' | 'steadfast' | 'pathao',
    recipientName: '',
    recipientPhone: '',
    recipientAddress: '',
    recipientDistrict: 'Dhaka',
    codAmount: '0',
    weightKg: '0.5',
    note: '',
  });
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ['courier-status'],
    queryFn: () =>
      portalFetch<{
        provider: string;
        configured: boolean;
        message: string;
        providers?: {
          steadfast: ProviderStatus;
          pathao: ProviderStatus;
        };
      }>('/couriers/status').then((r) => r.data),
  });

  const shipmentsQuery = useQuery({
    queryKey: ['courier-shipments'],
    queryFn: () => portalFetch<any[]>('/couriers/shipments').then((r) => r.data),
  });

  const createShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await portalFetch('/couriers/shipments', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey: `ship-${Date.now().toString(36)}`,
          referenceType: 'manual',
          ...form,
          codAmount: Number(form.codAmount) || 0,
          weightKg: Number(form.weightKg) || 0.5,
        }),
      });
      setMsg('Shipment booked with configured courier provider.');
      void qc.invalidateQueries({ queryKey: ['courier-shipments'] });
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const syncShipment = async (id: string) => {
    setErr(null);
    try {
      await portalFetch(`/couriers/shipments/${id}/sync`, { method: 'POST' });
      void qc.invalidateQueries({ queryKey: ['courier-shipments'] });
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const steadfast = statusQuery.data?.providers?.steadfast;
  const pathao = statusQuery.data?.providers?.pathao;

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">
            Courier Integration (Steadfast &amp; Pathao)
          </h1>
          <p className="text-xs text-ink-secondary">
            Plug-and-play `.env` setup for Steadfast and Pathao Courier APIs to dispatch and track eligible DeyNey deliveries.
          </p>
        </div>

        {/* Provider Cards: Steadfast & Pathao */}
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { name: 'Steadfast Courier', key: 'steadfast', info: steadfast },
            { name: 'Pathao Courier', key: 'pathao', info: pathao },
          ].map((item) => {
            const isReady = Boolean(item.info?.configured);
            return (
              <div
                key={item.key}
                className={`rounded border p-4 text-xs shadow-sm ${
                  isReady
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : 'border-amber-200 bg-amber-50 text-amber-950'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <Truck className="h-4 w-4 text-brand-primary" />
                    {item.name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                      isReady ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                    }`}
                  >
                    {isReady ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        Ready
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-3 w-3" />
                        Awaiting .env Keys
                      </>
                    )}
                  </span>
                </div>
                {item.info && (
                  <div className="mt-2 space-y-1">
                    <p className="text-[11px] opacity-85">Base URL: {item.info.baseUrl}</p>
                    <p className="text-[11px] font-medium">
                      Required `.env`: {item.info.requiredEnv.join(', ')}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {err && <div className="rounded bg-rose-50 p-3 text-xs text-rose-800">{err}</div>}
        {msg && <div className="rounded bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}

        <form onSubmit={createShipment} className="space-y-3 rounded border border-border bg-surface p-5 text-sm shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink-primary">Create Delivery Shipment</h2>
            <select
              value={form.provider}
              onChange={(e) => setForm({ ...form, provider: e.target.value as 'auto' | 'steadfast' | 'pathao' })}
              aria-label="Courier provider"
              className="min-h-[36px] rounded border border-border bg-background px-3 text-xs font-semibold"
            >
              <option value="auto">Provider: Auto (Configured Default)</option>
              <option value="steadfast">Steadfast Courier</option>
              <option value="pathao">Pathao Courier</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              placeholder="Recipient Name"
              value={form.recipientName}
              onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
              className="min-h-[40px] rounded border border-border bg-background px-3 text-xs"
            />
            <input
              required
              placeholder="Recipient Phone (017XXXXXXXX)"
              value={form.recipientPhone}
              onChange={(e) => setForm({ ...form, recipientPhone: e.target.value })}
              className="min-h-[40px] rounded border border-border bg-background px-3 text-xs"
            />
            <select
              value={form.recipientDistrict}
              onChange={(e) => setForm({ ...form, recipientDistrict: e.target.value })}
              className="min-h-[40px] rounded border border-border bg-background px-3 text-xs"
            >
              {BD_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              placeholder="Full Delivery Address"
              value={form.recipientAddress}
              onChange={(e) => setForm({ ...form, recipientAddress: e.target.value })}
              className="sm:col-span-2 min-h-[40px] rounded border border-border bg-background px-3 text-xs"
            />
            <input
              type="number"
              min={0}
              placeholder="COD Amount (৳)"
              value={form.codAmount}
              onChange={(e) => setForm({ ...form, codAmount: e.target.value })}
              className="min-h-[40px] rounded border border-border bg-background px-3 text-xs"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="number"
              step="0.1"
              min={0.1}
              placeholder="Weight (kg)"
              value={form.weightKg}
              onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              className="min-h-[40px] rounded border border-border bg-background px-3 text-xs"
            />
            <input
              placeholder="Delivery note (optional)"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className="sm:col-span-2 min-h-[40px] rounded border border-border bg-background px-3 text-xs"
            />
          </div>
          <button
            type="submit"
            className="min-h-[40px] rounded bg-brand-primary px-5 text-xs font-semibold text-white hover:bg-brand-secondary"
          >
            Dispatch Live Shipment
          </button>
        </form>

        <div className="portal-table-wrap rounded border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Tracking Code</th>
                <th scope="col" className="p-3">Provider</th>
                <th scope="col" className="p-3">Recipient</th>
                <th scope="col" className="p-3">COD</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(shipmentsQuery.data || []).map((s) => (
                <tr key={s._id}>
                  <td className="p-3 font-mono font-semibold">{s.trackingCode || s.idempotencyKey}</td>
                  <td className="p-3 uppercase font-semibold">{s.provider}</td>
                  <td className="p-3">
                    {s.recipientName} &middot; {s.recipientPhone} ({s.recipientDistrict})
                  </td>
                  <td className="p-3">৳{s.codAmount}</td>
                  <td className="p-3 uppercase">{s.status}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => void syncShipment(s._id)}
                      className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sync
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
