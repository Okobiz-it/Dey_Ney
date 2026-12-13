'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PaginationBar } from '@/components/PaginationBar';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { formatBdt, portalFetch } from '@/lib/api';
import { CreateOrderForm, OrderFormState } from './CreateOrderForm';
import { OrderDispatchModal } from './OrderDispatchModal';

const ORDER_STATUS_STYLE: Record<string, string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  confirmed: 'border-sky-200 bg-sky-50 text-sky-800',
  packed: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  dispatched: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  delivered: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  cancelled: 'border-rose-200 bg-rose-50 text-rose-800',
};

const EMPTY_ORDER_FORM: OrderFormState = {
  productId: '',
  productTitle: '',
  quantity: '1',
  unitPrice: '0',
  customerName: '',
  customerPhone: '',
  customerAddress: '',
  customerDistrict: 'Dhaka',
  paymentMethod: 'cod',
  codAmount: '',
  weightKg: '0.5',
  notes: '',
};

export function AdminOrdersClient() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [dispatchOrder, setDispatchOrder] = useState<any | null>(null);
  const [dispatchProvider, setDispatchProvider] = useState<'auto' | 'steadfast' | 'pathao'>('auto');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<OrderFormState>(EMPTY_ORDER_FORM);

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

  const officialProductsQuery = useQuery({
    queryKey: ['admin-official-products-select'],
    queryFn: () => portalFetch<any[]>('/products/admin?ownershipType=admin').then((r) => r.data),
  });

  const courierStatusQuery = useQuery({
    queryKey: ['courier-status'],
    queryFn: () => portalFetch<any>('/couriers/status').then((r) => r.data),
  });

  const createOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const qty = Math.max(1, Number(form.quantity) || 1);
      const unitPrice = Math.max(0, Number(form.unitPrice) || 0);
      await portalFetch('/orders', {
        method: 'POST',
        body: JSON.stringify({
          productId: form.productId || undefined,
          productTitle: form.productTitle,
          quantity: qty,
          unitPrice,
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          customerAddress: form.customerAddress,
          customerDistrict: form.customerDistrict,
          paymentMethod: form.paymentMethod,
          codAmount: form.codAmount !== '' ? Number(form.codAmount) : unitPrice * qty,
          weightKg: Number(form.weightKg) || 0.5,
          notes: form.notes || undefined,
        }),
      });
      setShowCreate(false);
      setForm(EMPTY_ORDER_FORM);
      setMsg('Order created successfully.');
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const updateOrderStatus = async (id: string, status: string) => {
    setErr(null);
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

  const confirmDispatch = async () => {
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
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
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
    try {
      await portalFetch(`/orders/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (error) {
      setDeleteId(null);
      setErr((error as Error).message);
    }
  };

  const summary = ordersQuery.data?.data?.summary || { total: 0, pending: 0, dispatched: 0, delivered: 0 };
  const orders = ordersQuery.data?.data?.orders || [];
  const meta = ordersQuery.data?.meta || { page: 1, limit: 20, total: orders.length, totalPages: 1 };
  const steadfastReady = Boolean(courierStatusQuery.data?.providers?.steadfast?.configured);
  const pathaoReady = Boolean(courierStatusQuery.data?.providers?.pathao?.configured);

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
              Manage official DeyNey orders and dispatch shipments directly via Steadfast or Pathao Courier.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                steadfastReady
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              Steadfast: {steadfastReady ? 'Ready' : 'Needs .env'}
            </span>
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                pathaoReady
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              Pathao: {pathaoReady ? 'Ready' : 'Needs .env'}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowCreate((v) => !v);
                setErr(null);
                setMsg(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Order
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
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
            {err}
          </div>
        )}

        {showCreate && (
          <CreateOrderForm
            form={form}
            setForm={setForm}
            officialProducts={officialProductsQuery.data || []}
            busy={busy}
            onSubmit={createOrder}
            onClose={() => setShowCreate(false)}
          />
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
              }}
              className="min-h-[38px] w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs"
            />
          </div>
          <ScrollableSelect
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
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

        <div className="portal-table-wrap rounded-xl border border-border bg-surface shadow-sm">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="whitespace-nowrap border-b border-border text-ink-secondary">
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
                  <td colSpan={6} className="p-10 text-center text-ink-secondary">
                    No orders found. Click &ldquo;Create Order&rdquo; to add an official order and dispatch via courier.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o._id} className="hover:bg-surface-warm/60">
                    <td className="p-3.5">
                      <p className="font-bold text-ink-primary">{o.orderNumber}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {new Date(o.createdAt).toLocaleDateString('en-BD')}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-ink-primary">{o.customerName}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {o.customerPhone} &middot; {o.customerDistrict}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <p className="max-w-[220px] truncate font-semibold text-ink-primary">
                        {o.productTitle} &times; {o.quantity}
                      </p>
                      <p className="text-[11px] font-bold tabular-nums text-brand-primary">
                        {formatBdt(o.totalAmount, 'fixed')} ({o.paymentMethod === 'cod' ? `COD ৳${o.codAmount}` : 'Paid'})
                      </p>
                    </td>
                    <td className="p-3.5">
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
                          { value: 'dispatched', label: 'Dispatched' },
                          { value: 'delivered', label: 'Delivered' },
                          { value: 'cancelled', label: 'Cancelled' },
                        ]}
                      />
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
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {!o.trackingCode ? (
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
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          totalPages={meta.totalPages}
          onPageChange={setPage}
        />
      </div>

      {dispatchOrder && (
        <OrderDispatchModal
          order={dispatchOrder}
          provider={dispatchProvider}
          setProvider={setDispatchProvider}
          busy={busy}
          onConfirm={() => void confirmDispatch()}
          onClose={() => setDispatchOrder(null)}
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
    </PortalShell>
  );
}
