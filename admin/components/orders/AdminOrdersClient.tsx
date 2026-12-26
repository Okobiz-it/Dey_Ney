'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Lock,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PaginationBar } from '@/components/PaginationBar';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';
import { OrderDispatchModal } from './OrderDispatchModal';

const ORDER_STATUS_STYLE: Record<string, string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  confirmed: 'border-sky-200 bg-sky-50 text-sky-800',
  packed: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  dispatched: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  delivered: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  cancelled: 'border-rose-200 bg-rose-50 text-rose-800',
};

function isOrderDispatchedOrLocked(order: any): boolean {
  return Boolean(
    order?.courierShipmentId ||
      order?.trackingCode ||
      ['dispatched', 'delivered', 'cancelled'].includes(order?.status)
  );
}

export function AdminOrdersClient() {
  const router = useRouter();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dispatchOrder, setDispatchOrder] = useState<any | null>(null);
  const [bulkDispatchOpen, setBulkDispatchOpen] = useState(false);
  const [dispatchProvider, setDispatchProvider] = useState<'steadfast' | 'pathao'>('steadfast');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', statusFilter, search, page],
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (statusFilter) sp.set('status', statusFilter);
      if (search) sp.set('q', search);
      return portalFetch<{
        orders: any[];
        summary: { total: number; pending: number; dispatched: number; delivered: number };
      }>(`/orders?${sp.toString()}`);
    },
  });

  const summary = ordersQuery.data?.data?.summary || { total: 0, pending: 0, dispatched: 0, delivered: 0 };
  const orders = ordersQuery.data?.data?.orders || [];
  const meta = ordersQuery.data?.meta || { page: 1, limit: 20, total: orders.length, totalPages: 1 };

  const visibleOrderMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const o of orders) map.set(o._id, o);
    return map;
  }, [orders]);

  const visibleSelectedIds = useMemo(
    () => selectedIds.filter((id) => visibleOrderMap.has(id)),
    [selectedIds, visibleOrderMap]
  );

  const dispatchableSelectedIds = useMemo(
    () => visibleSelectedIds.filter((id) => !isOrderDispatchedOrLocked(visibleOrderMap.get(id))),
    [visibleSelectedIds, visibleOrderMap]
  );

  const allVisibleSelected = orders.length > 0 && visibleSelectedIds.length === orders.length;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(orders.map((o) => o._id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const updateOrderStatus = async (id: string, status: string) => {
    setErr(null);
    setMsg(null);
    try {
      await portalFetch(`/orders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const confirmSingleDispatch = async () => {
    if (!dispatchOrder) return;
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      await portalFetch(`/orders/${dispatchOrder._id}/dispatch`, {
        method: 'POST',
        body: JSON.stringify({ provider: dispatchProvider }),
      });
      setMsg(`Order ${dispatchOrder.orderNumber} dispatched via courier.`);
      setDispatchOrder(null);
      setSelectedIds((prev) => prev.filter((id) => id !== dispatchOrder._id));
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirmBulkDispatch = async () => {
    if (dispatchableSelectedIds.length === 0) return;
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const res = await portalFetch<{
        dispatchedCount: number;
        skipped: { orderNumber: string }[];
        failed: { orderNumber: string; error: string }[];
      }>('/orders/bulk-dispatch', {
        method: 'POST',
        body: JSON.stringify({
          orderIds: dispatchableSelectedIds,
          provider: dispatchProvider,
        }),
      });
      const { dispatchedCount, failed } = res.data;
      if (failed.length > 0 && dispatchedCount === 0) {
        setErr(failed[0].error || 'Failed to dispatch selected orders.');
      } else if (failed.length > 0) {
        setMsg(`Dispatched ${dispatchedCount} order(s). ${failed.length} order(s) failed: ${failed[0].error}`);
      } else {
        setMsg(`Successfully dispatched ${dispatchedCount} order(s) via courier.`);
      }
      setBulkDispatchOpen(false);
      setSelectedIds([]);
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const syncCourier = async (shipmentId: string) => {
    setErr(null);
    try {
      await portalFetch(`/couriers/shipments/${shipmentId}/sync`, { method: 'POST' });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const deleteOrder = async () => {
    if (!deleteId) return;
    setErr(null);
    setMsg(null);
    try {
      await portalFetch(`/orders/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteId));
      setMsg('Order deleted.');
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
    } catch (error) {
      setDeleteId(null);
      setErr((error as Error).message);
    }
  };

  const confirmBulkDelete = async () => {
    if (visibleSelectedIds.length === 0) return;
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const res = await portalFetch<{ deletedCount: number }>('/orders/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ orderIds: visibleSelectedIds }),
      });
      setBulkDeleteOpen(false);
      setSelectedIds([]);
      setMsg(`Deleted ${res.data.deletedCount} selected order(s).`);
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
    } catch (error) {
      setBulkDeleteOpen(false);
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3.5 shadow-sm sm:px-6 sm:py-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-primary">
              <ShoppingBag className="h-5 w-5 text-brand-primary" />
              Orders &amp; Courier Dispatch
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Manage official DeyNey orders, bulk dispatch via courier, or click any order to inspect full details.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: 'Total Orders', value: summary.total, icon: ShoppingBag, tone: 'bg-surface-warm text-brand-primary' },
            { label: 'Pending / Packing', value: summary.pending, icon: Clock, tone: 'bg-amber-50 text-amber-700' },
            { label: 'Dispatched', value: summary.dispatched, icon: Truck, tone: 'bg-sky-50 text-sky-700' },
            { label: 'Delivered', value: summary.delivered, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-xl border border-border bg-surface p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-ink-secondary">{k.label}</p>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${k.tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-ink-primary">{k.value}</p>
              </div>
            );
          })}
        </div>

        {msg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900">
            <span>{msg}</span>
            <button
              type="button"
              onClick={() => setMsg(null)}
              aria-label="Dismiss message"
              className="shrink-0 rounded p-1 text-emerald-800 hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {err && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
            <span>{err}</span>
            <button
              type="button"
              onClick={() => setErr(null)}
              aria-label="Dismiss error"
              className="shrink-0 rounded p-1 text-rose-800 hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              placeholder="Search order #, customer, phone, or tracking code..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                setSelectedIds([]);
              }}
              className="min-h-[38px] w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs"
            />
          </div>
          <ScrollableSelect
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
              setSelectedIds([]);
            }}
            className="w-full sm:w-48"
            buttonClassName="min-h-[38px] bg-background text-xs font-medium"
            options={[
              { value: '', label: 'All Order Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'confirmed', label: 'Confirmed' },
              { value: 'packed', label: 'Packed' },
              { value: 'dispatched', label: 'Dispatched' },
              { value: 'delivered', label: 'Delivered' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>

        {visibleSelectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bold text-ink-primary">
                {visibleSelectedIds.length} order{visibleSelectedIds.length === 1 ? '' : 's'} selected
              </span>
              {dispatchableSelectedIds.length < visibleSelectedIds.length && (
                <span className="rounded bg-white/80 px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                  {dispatchableSelectedIds.length} eligible for bulk dispatch
                </span>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="font-semibold text-ink-secondary underline hover:text-ink-primary"
              >
                Clear selection
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || dispatchableSelectedIds.length === 0}
                title={
                  dispatchableSelectedIds.length === 0
                    ? 'Already-dispatched or cancelled orders cannot be dispatched again'
                    : undefined
                }
                onClick={() => {
                  setErr(null);
                  setMsg(null);
                  setBulkDispatchOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Truck className="h-3.5 w-3.5" />
                Dispatch Selected ({dispatchableSelectedIds.length})
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setErr(null);
                  setMsg(null);
                  setBulkDeleteOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-danger hover:bg-rose-600 hover:text-white disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Selected ({visibleSelectedIds.length})
              </button>
            </div>
          </div>
        )}

        <div className="portal-table-wrap rounded-xl border border-border bg-surface shadow-sm">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead>
              <tr className="whitespace-nowrap border-b border-border text-ink-secondary">
                <th scope="col" className="w-11 p-3.5">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all orders on this page"
                    className="h-4 w-4 cursor-pointer rounded accent-brand-primary"
                  />
                </th>
                <th scope="col" className="p-3.5">Order</th>
                <th scope="col" className="p-3.5">Customer</th>
                <th scope="col" className="p-3.5">Item &amp; Total</th>
                <th scope="col" className="p-3.5">Order Status</th>
                <th scope="col" className="p-3.5">Courier &amp; Tracking</th>
                <th scope="col" className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-ink-secondary">
                    No customer orders found.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const locked = isOrderDispatchedOrLocked(o);
                  const isDispatched = Boolean(
                    o.courierShipmentId || o.trackingCode || o.status === 'dispatched' || o.status === 'delivered'
                  );
                  const checked = visibleSelectedIds.includes(o._id);
                  const mainImg =
                    o.productId?.images?.find((img: any) => img.isMain) || o.productId?.images?.[0];

                  return (
                    <tr
                      key={o._id}
                      onClick={() => router.push(`/admin/orders/${o._id}`)}
                      className={`cursor-pointer transition-colors hover:bg-surface-warm/70 ${
                        !o.seenByAdmin ? 'bg-amber-50/35' : ''
                      }`}
                    >
                      <td
                        className="p-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOne(o._id)}
                          aria-label={`Select order ${o.orderNumber}`}
                          className="h-4 w-4 cursor-pointer rounded accent-brand-primary"
                        />
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink-primary">{o.orderNumber}</span>
                          {!o.seenByAdmin && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-800">
                              New
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-ink-secondary">
                          {new Date(o.createdAt).toLocaleDateString('en-BD', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </td>
                      <td className="p-3.5">
                        <p className="font-semibold text-ink-primary">{o.customerName}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {o.customerPhone} &middot; {o.customerDistrict}
                        </p>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={resolveAssetUrl(mainImg?.variants?.thumb || mainImg?.url)}
                            alt={o.productTitle}
                            className="h-9 w-9 shrink-0 rounded-md border border-border bg-surface-warm object-cover"
                          />
                          <div className="min-w-0">
                            <p className="max-w-[200px] truncate font-semibold text-ink-primary">
                              {o.productTitle} &times; {o.quantity}
                            </p>
                            {o.variantLabel && (
                              <span className="mt-0.5 inline-flex items-center gap-1 rounded border border-border bg-surface-warm px-1.5 py-0.5 text-[10px] font-bold text-ink-primary">
                                {o.variantColor && (
                                  <span
                                    aria-hidden="true"
                                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/20"
                                    style={{ backgroundColor: o.variantColor }}
                                  />
                                )}
                                <span className="max-w-[140px] truncate">{o.variantLabel}</span>
                              </span>
                            )}
                            <p className="text-[11px] font-bold tabular-nums text-brand-primary">
                              {formatBdt(o.totalAmount, 'fixed')} (
                              {o.paymentMethod === 'cod' ? (
                                `COD ৳${o.codAmount}`
                              ) : o.paymentMethod === 'bkash' ? (
                                <span className="text-[#e2136e]">
                                  bKash ৳{o.bkashDetails?.amount ?? 0}
                                  {o.bkashDetails?.transactionId ? ` · ${o.bkashDetails.transactionId}` : ''}
                                  {' · '}
                                  <span className="text-brand-primary">
                                    Due ৳
                                    {Math.max(
                                      0,
                                      (Number(o.totalAmount) || 0) -
                                        (Number(o.bkashDetails?.amount) || 0)
                                    )}
                                  </span>
                                </span>
                              ) : (
                                'Paid'
                              )}
                              )
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                        {locked ? (
                          <div className="space-y-0.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold capitalize ${
                                ORDER_STATUS_STYLE[o.status] || 'border-border bg-background'
                              }`}
                            >
                              <Lock className="h-3 w-3 opacity-70" aria-hidden="true" />
                              {o.status}
                            </span>
                            {isDispatched && (
                              <p className="text-[10px] text-ink-secondary">Auto via webhook</p>
                            )}
                          </div>
                        ) : (
                          <ScrollableSelect
                            value={o.status}
                            onValueChange={(val) => void updateOrderStatus(o._id, val)}
                            className="w-32"
                            buttonClassName={`min-h-[30px] px-2.5 py-1 text-[11px] font-bold capitalize ${
                              ORDER_STATUS_STYLE[o.status] || 'border-border bg-background'
                            }`}
                            options={[
                              { value: 'pending', label: 'Pending' },
                              { value: 'confirmed', label: 'Confirmed' },
                              { value: 'packed', label: 'Packed' },
                              { value: 'cancelled', label: 'Cancelled' },
                            ]}
                          />
                        )}
                      </td>
                      <td className="p-3.5">
                        {o.trackingCode ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-bold uppercase text-emerald-800">
                              <PackageCheck className="h-3 w-3" />
                              {o.courierProvider || 'courier'}
                            </span>
                            <p className="font-mono text-[11px] text-ink-primary">{o.trackingCode}</p>
                            {(o.courierStatus || o.courierShipmentId?.status) && (
                              <p className="text-[10px] font-semibold capitalize text-ink-secondary">
                                {String(o.courierStatus || o.courierShipmentId?.status).replace(/_/g, ' ')}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-ink-secondary">Not dispatched</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {!locked ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDispatchOrder(o);
                                setErr(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-brand-primary hover:bg-emerald-100"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              Dispatch Courier
                            </button>
                          ) : (
                            o.courierShipmentId?._id && (
                              <button
                                type="button"
                                onClick={() => void syncCourier(o.courierShipmentId._id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary hover:border-brand-primary"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Sync
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteId(o._id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-danger hover:bg-rose-600 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          totalPages={meta.totalPages}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            setSelectedIds([]);
          }}
        />
      </div>

      {dispatchOrder && (
        <OrderDispatchModal
          order={dispatchOrder}
          provider={dispatchProvider}
          setProvider={setDispatchProvider}
          busy={busy}
          onConfirm={() => void confirmSingleDispatch()}
          onClose={() => setDispatchOrder(null)}
        />
      )}

      {bulkDispatchOpen && dispatchableSelectedIds.length > 0 && (
        <OrderDispatchModal
          bulkCount={dispatchableSelectedIds.length}
          provider={dispatchProvider}
          setProvider={setDispatchProvider}
          busy={busy}
          onConfirm={() => void confirmBulkDispatch()}
          onClose={() => setBulkDispatchOpen(false)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Order?"
        description="This permanently removes the order record from the admin orders list."
        confirmLabel="Delete Order"
        tone="danger"
        onConfirm={() => void deleteOrder()}
        onCancel={() => setDeleteId(null)}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        title={`Delete ${visibleSelectedIds.length} Selected Order${visibleSelectedIds.length === 1 ? '' : 's'}?`}
        description="This permanently removes all selected order records. Tracked inventory for undispatched public orders will be restored automatically."
        confirmLabel={`Delete ${visibleSelectedIds.length} Order${visibleSelectedIds.length === 1 ? '' : 's'}`}
        tone="danger"
        onConfirm={() => void confirmBulkDelete()}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </PortalShell>
  );
}
