'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PaginationBar } from '@/components/PaginationBar';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { formatBdt, portalFetch } from '@/lib/api';
import { OrderDispatchModal } from './OrderDispatchModal';
import {
  OrdersTable,
  isOrderDispatched,
  isOrderDispatchedOrLocked,
} from './OrdersTable';

export function AdminOrdersClient() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dispatchOrder, setDispatchOrder] = useState<any | null>(null);
  const [bulkDispatchOpen, setBulkDispatchOpen] = useState(false);
  const [dispatchProvider, setDispatchProvider] = useState<'steadfast' /* | 'pathao' */>('steadfast');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [removeParcelOrder, setRemoveParcelOrder] = useState<any | null>(null);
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

  const balanceQuery = useQuery({
    queryKey: ['steadfast-balance'],
    queryFn: () => portalFetch<{ currentBalance: number }>('/couriers/steadfast/balance').then((r) => r.data),
    staleTime: 60_000,
    retry: false, // Never retry in a loop on 401/429 per Steadfast API guide
    refetchOnWindowFocus: false,
  });

  const summary = ordersQuery.data?.data?.summary || { total: 0, pending: 0, dispatched: 0, delivered: 0 };
  const orders = ordersQuery.data?.data?.orders || [];
  const meta = ordersQuery.data?.meta || { page: 1, limit: 20, total: orders.length, totalPages: 1 };

  const visibleOrderMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const o of orders) map.set(o._id, o);
    return map;
  }, [orders]);

  const selectableOrders = useMemo(
    () => orders.filter((o) => !isOrderDispatched(o)),
    [orders]
  );

  const visibleSelectedIds = useMemo(
    () =>
      selectedIds.filter((id) => {
        const ord = visibleOrderMap.get(id);
        return Boolean(ord && !isOrderDispatched(ord));
      }),
    [selectedIds, visibleOrderMap]
  );

  const dispatchableSelectedIds = useMemo(
    () => visibleSelectedIds.filter((id) => !isOrderDispatchedOrLocked(visibleOrderMap.get(id))),
    [visibleSelectedIds, visibleOrderMap]
  );

  const allVisibleSelected =
    selectableOrders.length > 0 && visibleSelectedIds.length === selectableOrders.length;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(selectableOrders.map((o) => o._id));
    }
  };

  const toggleSelectOne = (id: string) => {
    const ord = visibleOrderMap.get(id);
    if (!ord || isOrderDispatched(ord)) return;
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

  const confirmRemoveParcel = async () => {
    if (!removeParcelOrder) return;
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const res = await portalFetch<{ order: any; result: { message: string } }>(
        `/orders/${removeParcelOrder._id}/remove-parcel`,
        {
          method: 'POST',
          body: JSON.stringify({
            reason: `Removed from admin panel for order ${removeParcelOrder.orderNumber}`,
          }),
        }
      );
      setMsg(res.message || `Parcel removed from Steadfast for ${removeParcelOrder.orderNumber}.`);
      setRemoveParcelOrder(null);
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      void qc.invalidateQueries({ queryKey: ['steadfast-balance'] });
    } catch (error) {
      setRemoveParcelOrder(null);
      setErr((error as Error).message);
    } finally {
      setBusy(false);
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

          <div
            className="flex items-center gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 shadow-sm"
            title={
              balanceQuery.isError
                ? (balanceQuery.error as Error)?.message || 'Unable to load Steadfast balance'
                : 'Current receivable balance in your Steadfast Courier account'
            }
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-primary ring-1 ring-emerald-200/70">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-[116px]">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900/80">
                  Steadfast Balance
                </span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    balanceQuery.isError
                      ? 'bg-rose-500'
                      : balanceQuery.isSuccess
                      ? 'bg-emerald-500'
                      : 'bg-amber-400'
                  }`}
                  aria-hidden="true"
                />
              </div>
              {balanceQuery.isLoading ? (
                <div className="mt-1 flex items-center gap-1.5">
                  <LoadingSpinner size="sm" />
                  <span className="text-[11px] font-medium text-ink-secondary">Loading...</span>
                </div>
              ) : balanceQuery.isError ? (
                <p className="text-xs font-bold text-rose-700">Unavailable</p>
              ) : (
                <p className="text-base font-extrabold leading-tight tabular-nums text-brand-primary">
                  {formatBdt(balanceQuery.data?.currentBalance ?? 0, 'fixed')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => void balanceQuery.refetch()}
              disabled={balanceQuery.isFetching}
              aria-label="Refresh Steadfast balance"
              title="Refresh balance"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-white text-ink-secondary transition-colors hover:border-brand-primary hover:text-brand-primary disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${balanceQuery.isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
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

        <OrdersTable
          orders={orders}
          selectableOrdersCount={selectableOrders.length}
          visibleSelectedIds={visibleSelectedIds}
          allVisibleSelected={allVisibleSelected}
          busy={busy}
          onToggleSelectAll={toggleSelectAll}
          onToggleSelectOne={toggleSelectOne}
          onUpdateStatus={(id, status) => void updateOrderStatus(id, status)}
          onDispatch={(o) => {
            setDispatchOrder(o);
            setErr(null);
          }}
          onRemoveParcel={(o) => {
            setErr(null);
            setMsg(null);
            setRemoveParcelOrder(o);
          }}
          onDelete={(id) => setDeleteId(id)}
        />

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
        open={Boolean(removeParcelOrder)}
        title={`Remove Parcel for ${removeParcelOrder?.orderNumber || ''}?`}
        description="This submits a return/cancellation request to Steadfast (their API uses Return Requests rather than hard deletion) and reverts this order back to Pending. If the parcel was already deleted inside the Steadfast panel, confirming will restore this order immediately."
        confirmLabel={busy ? 'Removing...' : 'Yes, Remove Parcel'}
        tone="danger"
        onConfirm={() => void confirmRemoveParcel()}
        onCancel={() => setRemoveParcelOrder(null)}
      />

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
