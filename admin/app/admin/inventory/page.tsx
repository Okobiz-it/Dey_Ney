'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Minus, Plus, Search, X } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { portalFetch } from '@/lib/api';

interface InventorySummary {
  totalProducts: number;
  trackedProducts: number;
  totalUnits: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export default function AdminInventoryPage() {
  const qc = useQueryClient();
  const [scope, setScope] = useState<'admin' | 'all'>('admin');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [editing, setEditing] = useState<{
    id: string;
    title: string;
    qty: string;
    threshold: string;
    avail: string;
    reason: string;
  } | null>(null);
  const [logsProduct, setLogsProduct] = useState<{ id: string; title: string } | null>(null);

  const inventoryQuery = useQuery({
    queryKey: ['admin-inventory', scope, lowStockOnly, searchText],
    queryFn: () => {
      const qs = new URLSearchParams({
        scope,
        ...(lowStockOnly ? { lowStock: 'true' } : {}),
        ...(searchText.trim() ? { q: searchText.trim() } : {}),
      }).toString();
      return portalFetch<any[]>(`/inventory?${qs}`);
    },
  });

  const logsQuery = useQuery({
    queryKey: ['admin-inventory-logs', logsProduct?.id],
    enabled: Boolean(logsProduct?.id),
    queryFn: () => portalFetch<any[]>(`/inventory/${logsProduct!.id}/logs`).then((r) => r.data),
  });

  const quickAdjust = async (item: any, delta: number) => {
    await portalFetch(`/inventory/${item._id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        delta,
        availability: item.availability,
        reason: delta > 0 ? `Quick stock increment (+${delta})` : `Quick stock decrement (${delta})`,
      }),
    });
    void qc.invalidateQueries({ queryKey: ['admin-inventory'] });
  };

  const saveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await portalFetch(`/inventory/${editing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        inventoryQuantity: editing.qty !== '' ? Number(editing.qty) : null,
        lowStockThreshold: editing.threshold !== '' ? Number(editing.threshold) : 5,
        availability: editing.avail,
        reason: editing.reason || 'Admin inventory update',
      }),
    });
    setEditing(null);
    void qc.invalidateQueries({ queryKey: ['admin-inventory'] });
  };

  const items = inventoryQuery.data?.data || [];
  const summary = (inventoryQuery.data?.meta as { summary?: InventorySummary } | undefined)?.summary;

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink-primary">Admin Product Inventory Control</h1>
            <p className="text-xs text-ink-secondary">
              Accurate unit-level stock management, low-stock alerts, and audit logs for DeyNey official inventory.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScope('admin')}
              className={`rounded px-3 py-1.5 text-xs font-semibold ${
                scope === 'admin'
                  ? 'bg-brand-primary text-white'
                  : 'border border-border bg-surface text-ink-secondary'
              }`}
            >
              My Inventory (Admin)
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded px-3 py-1.5 text-xs font-semibold ${
                scope === 'all'
                  ? 'bg-brand-primary text-white'
                  : 'border border-border bg-surface text-ink-secondary'
              }`}
            >
              All Listings
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        {summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded border border-border bg-surface p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-ink-secondary">Tracked Products</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-ink-primary">
                {summary.trackedProducts} / {summary.totalProducts}
              </p>
            </div>
            <div className="rounded border border-border bg-surface p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-ink-secondary">Total Stock Units</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-brand-primary">
                {summary.totalUnits}
              </p>
            </div>
            <div className="rounded border border-border bg-surface p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-ink-secondary">Low Stock Alerts</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-amber-600">
                {summary.lowStockCount}
              </p>
            </div>
            <div className="rounded border border-border bg-surface p-3.5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-ink-secondary">Out of Stock</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-rose-600">
                {summary.outOfStockCount}
              </p>
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface p-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              placeholder="Search product in inventory..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="min-h-[36px] w-full rounded border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="h-4 w-4 accent-brand-primary"
            />
            Low Stock Only
          </label>
        </div>

        {/* Inline Precise Stock Editor */}
        {editing && (
          <form
            onSubmit={saveAdjustment}
            className="space-y-3 rounded border-2 border-brand-primary bg-surface p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-ink-primary">Adjusting: {editing.title}</p>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close editor">
                <X className="h-4 w-4 text-ink-secondary" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-5">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-ink-secondary">Quantity</label>
                <input
                  type="number"
                  min={0}
                  placeholder="Untracked if blank"
                  value={editing.qty}
                  onChange={(e) => setEditing({ ...editing, qty: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded border border-border bg-background px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-ink-secondary">Alert Threshold</label>
                <input
                  type="number"
                  min={0}
                  value={editing.threshold}
                  onChange={(e) => setEditing({ ...editing, threshold: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded border border-border bg-background px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-ink-secondary">Availability</label>
                <select
                  value={editing.avail}
                  onChange={(e) => setEditing({ ...editing, avail: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded border border-border bg-background px-2.5 text-xs"
                >
                  <option value="in_stock">In Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                  <option value="made_to_order">Made to Order</option>
                  <option value="discontinued">Discontinued</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-ink-secondary">Reason</label>
                <input
                  type="text"
                  placeholder="Restock, sold, damaged..."
                  value={editing.reason}
                  onChange={(e) => setEditing({ ...editing, reason: e.target.value })}
                  className="mt-1 min-h-[38px] w-full rounded border border-border bg-background px-2.5 text-xs"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  className="min-h-[38px] flex-1 rounded bg-brand-primary px-3 text-xs font-bold text-white hover:bg-brand-secondary"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Inventory Table */}
        <div className="portal-table-wrap rounded border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Product</th>
                <th scope="col" className="p-3">Owner</th>
                <th scope="col" className="p-3">Availability</th>
                <th scope="col" className="p-3">Stock Qty</th>
                <th scope="col" className="p-3">Quick Adjust</th>
                <th scope="col" className="p-3">Threshold</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => {
                const isLow =
                  item.inventoryQuantity !== null &&
                  item.inventoryQuantity !== undefined &&
                  item.inventoryQuantity <= (item.lowStockThreshold ?? 5);
                return (
                  <tr key={item._id} className="hover:bg-surface-warm">
                    <td className="p-3 font-semibold text-ink-primary">{item.title}</td>
                    <td className="p-3 text-ink-secondary">
                      {item.ownershipType === 'admin'
                        ? 'DeyNey Admin'
                        : item.sellerInfo?.name || 'Community'}
                    </td>
                    <td className="p-3 capitalize">{String(item.availability).replace('_', ' ')}</td>
                    <td className="p-3 font-bold tabular-nums">
                      {item.inventoryQuantity ?? 'Untracked'}
                      {isLow && (
                        <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800">
                          Low
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void quickAdjust(item, -1)}
                          disabled={item.inventoryQuantity === 0}
                          aria-label="Decrease stock by 1"
                          className="rounded border border-border bg-background p-1 hover:border-brand-primary disabled:opacity-40"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void quickAdjust(item, 1)}
                          aria-label="Increase stock by 1"
                          className="rounded border border-border bg-background p-1 hover:border-brand-primary"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="p-3 tabular-nums">{item.lowStockThreshold ?? 5}</td>
                    <td className="p-3 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            id: item._id,
                            title: item.title,
                            qty:
                              item.inventoryQuantity !== null && item.inventoryQuantity !== undefined
                                ? String(item.inventoryQuantity)
                                : '',
                            threshold: String(item.lowStockThreshold ?? 5),
                            avail: item.availability,
                            reason: '',
                          })
                        }
                        className="font-semibold text-brand-primary hover:underline"
                      >
                        Adjust
                      </button>
                      <button
                        type="button"
                        onClick={() => setLogsProduct({ id: item._id, title: item.title })}
                        className="inline-flex items-center gap-1 font-semibold text-ink-secondary hover:text-brand-primary"
                      >
                        <History className="h-3 w-3" />
                        Logs
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Audit History Panel */}
        {logsProduct && (
          <div className="rounded border border-border bg-surface p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
              <h2 className="text-sm font-bold text-ink-primary">
                Stock Audit Trail: {logsProduct.title}
              </h2>
              <button type="button" onClick={() => setLogsProduct(null)}>
                <X className="h-4 w-4 text-ink-secondary" />
              </button>
            </div>
            {(logsQuery.data || []).length === 0 ? (
              <p className="text-xs text-ink-secondary">No stock adjustment history yet.</p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {(logsQuery.data || []).map((log) => (
                  <li key={log._id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-semibold text-ink-primary">{log.reason}</span>
                      <span className="ml-2 text-ink-secondary">
                        ({log.previousQuantity ?? '—'} &rarr; {log.newQuantity ?? '—'}) &middot;{' '}
                        {log.previousAvailability} &rarr; {log.newAvailability}
                      </span>
                    </div>
                    <span className="text-[11px] text-ink-secondary">
                      {new Date(log.createdAt).toLocaleString('en-BD')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
