'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  Mail,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  RefreshCw,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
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

export function AdminOrderDetailClient({ orderId }: { orderId: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [dispatchProvider, setDispatchProvider] = useState<'steadfast' | 'pathao'>('steadfast');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const orderQuery = useQuery({
    queryKey: ['admin-order-detail', orderId],
    queryFn: () => portalFetch<any>(`/orders/${orderId}`).then((r) => r.data),
  });

  // Refresh unread count & order list once order detail loads (GET /orders/:id marks seenByAdmin=true)
  useEffect(() => {
    if (orderQuery.data?._id) {
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    }
  }, [orderQuery.data?._id, qc]);

  const copyText = (key: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    }
  };

  const updateStatus = async (status: string) => {
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      await portalFetch(`/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMsg(`Order status updated to "${status}".`);
      void qc.invalidateQueries({ queryKey: ['admin-order-detail', orderId] });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirmDispatch = async () => {
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      await portalFetch(`/orders/${orderId}/dispatch`, {
        method: 'POST',
        body: JSON.stringify({ provider: dispatchProvider }),
      });
      setDispatchOpen(false);
      setMsg('Order dispatched via courier. Future status updates will sync automatically via webhook.');
      void qc.invalidateQueries({ queryKey: ['admin-order-detail', orderId] });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const syncCourier = async (shipmentId: string) => {
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      await portalFetch(`/couriers/shipments/${shipmentId}/sync`, { method: 'POST' });
      setMsg('Courier tracking status synced.');
      void qc.invalidateQueries({ queryKey: ['admin-order-detail', orderId] });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const deleteOrder = async () => {
    setErr(null);
    setBusy(true);
    try {
      await portalFetch(`/orders/${orderId}`, { method: 'DELETE' });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      router.replace('/admin/orders');
    } catch (error) {
      setDeleteOpen(false);
      setErr((error as Error).message);
      setBusy(false);
    }
  };

  const order = orderQuery.data;
  const product = order?.productId && typeof order.productId === 'object' ? order.productId : null;
  const shipment =
    order?.courierShipmentId && typeof order.courierShipmentId === 'object'
      ? order.courierShipmentId
      : null;

  const isLocked = Boolean(
    order?.courierShipmentId ||
      order?.trackingCode ||
      ['dispatched', 'delivered', 'cancelled'].includes(order?.status)
  );
  const isDispatched = Boolean(
    order?.courierShipmentId ||
      order?.trackingCode ||
      order?.status === 'dispatched' ||
      order?.status === 'delivered'
  );

  const mainImg = product?.images?.find((img: any) => img.isMain) || product?.images?.[0];
  const itemSubtotal = (Number(order?.unitPrice) || 0) * (Number(order?.quantity) || 1);
  const deliveryFee = Number(order?.deliveryFee) || 0;

  const optionTypeLabels: Record<string, string> = {
    size: 'Size',
    color: 'Color',
    size_color: 'Size + Color',
    weight: 'Weight',
    weight_color: 'Weight + Color',
    year: 'Year',
    year_color: 'Year + Color',
    volume: 'Volume / Capacity',
    pack: 'Pack / Set',
    custom: 'Option',
  };
  const effectiveOptionType = order?.variantOptionType || product?.stockOptionType || 'simple';
  const matchedVariant = Array.isArray(product?.stockVariants)
    ? product.stockVariants.find(
        (v: any) => order?.variantId && v._id && String(v._id) === String(order.variantId)
      ) ||
      product.stockVariants.find((v: any) => {
        const formatted = v.color ? `${v.label} · ${v.color}` : v.label;
        return order?.variantLabel && formatted === order.variantLabel;
      })
    : null;
  const resolvedVariantColor =
    order?.variantColor ||
    (matchedVariant
      ? effectiveOptionType === 'color'
        ? matchedVariant.label
        : matchedVariant.color
      : null);
  const currentOptionQty =
    matchedVariant && typeof matchedVariant.quantity === 'number'
      ? matchedVariant.quantity
      : typeof product?.inventoryQuantity === 'number'
      ? product.inventoryQuantity
      : null;

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-5">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3.5 shadow-sm sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Orders
            </Link>

            {order && (
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-base font-extrabold text-ink-primary sm:text-lg">
                  {order.orderNumber}
                </h1>
                <button
                  type="button"
                  onClick={() => copyText('orderNumber', order.orderNumber)}
                  title="Copy order number"
                  className="rounded p-1 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                >
                  {copiedKey === 'orderNumber' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                    ORDER_STATUS_STYLE[order.status] || 'border-border bg-background'
                  }`}
                >
                  {isLocked && <Lock className="h-3 w-3 opacity-70" />}
                  {order.status}
                </span>
              </div>
            )}
          </div>

          {order && (
            <div className="flex flex-wrap items-center gap-2">
              {!isLocked ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDispatchOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary disabled:opacity-50"
                >
                  <Truck className="h-3.5 w-3.5" />
                  Dispatch Courier
                </button>
              ) : (
                shipment?._id && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void syncCourier(shipment._id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink-primary hover:border-brand-primary disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Courier Status
                  </button>
                )
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-danger hover:bg-rose-600 hover:text-white disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Order
              </button>
            </div>
          )}
        </div>

        {msg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900">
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
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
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

        {orderQuery.isLoading ? (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-xl border border-border bg-surface lg:col-span-8" />
            <div className="h-72 animate-pulse rounded-xl border border-border bg-surface lg:col-span-4" />
          </div>
        ) : !order ? (
          <div className="rounded-xl border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
            Order not found or may have been deleted.
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-12">
            {/* LEFT COLUMN (8 cols): Ordered Product + Pricing + Courier Timeline + Notes */}
            <div className="space-y-5 lg:col-span-8">
              {/* Ordered Item & Payment Breakdown */}
              <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                    <Package className="h-4 w-4 text-brand-primary" />
                    Ordered Product &amp; Pricing
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(order.createdAt).toLocaleString('en-BD', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-warm">
                      <img
                        src={resolveAssetUrl(mainImg?.variants?.medium || mainImg?.url)}
                        alt={order.productTitle}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-base font-extrabold text-ink-primary">
                            {order.productTitle}
                          </h3>
                          {product?.titleBn && (
                            <p className="text-xs text-ink-secondary">{product.titleBn}</p>
                          )}
                        </div>
                        {product?._id && (
                          <Link
                            href={`/admin/products/${product._id}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-brand-primary hover:border-brand-primary"
                          >
                            View Product
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        <span className="rounded-md border border-border bg-background px-2.5 py-1 font-semibold text-ink-primary">
                          Unit Price: <span className="tabular-nums">{formatBdt(order.unitPrice, 'fixed')}</span>
                        </span>
                        <span className="rounded-md border border-border bg-background px-2.5 py-1 font-semibold text-ink-primary">
                          Quantity: <span className="tabular-nums">&times;{order.quantity}</span>
                        </span>
                        {product?.condition && (
                          <span className="rounded-md border border-border bg-background px-2.5 py-1 font-semibold capitalize text-ink-secondary">
                            Condition: {String(product.condition).replace('_', ' ')}
                          </span>
                        )}
                        {product?.productCode && (
                          <span className="rounded-md border border-border bg-background px-2.5 py-1 font-mono text-[11px] font-bold text-ink-secondary">
                            {product.productCode}
                          </span>
                        )}
                      </div>

                      {/* Ordered Stock / Variant Fulfillment Box (Admin-only stock count included) */}
                      {(order.variantLabel || resolvedVariantColor || currentOptionQty !== null) && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-brand-primary/25 bg-emerald-50/50 px-3.5 py-2.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                              {order.variantLabel
                                ? `Selected ${optionTypeLabels[effectiveOptionType] || 'Option'}:`
                                : 'Stock Info:'}
                            </span>

                            {resolvedVariantColor && (
                              <span
                                title={resolvedVariantColor}
                                className="inline-flex h-5 w-5 shrink-0 rounded-full border border-white shadow-sm ring-1 ring-black/20"
                                style={{ backgroundColor: resolvedVariantColor }}
                              />
                            )}

                            {order.variantLabel ? (
                              <span className="font-extrabold text-ink-primary">
                                {order.variantLabel}
                              </span>
                            ) : (
                              <span className="font-semibold text-ink-secondary">
                                Standard (Single Stock)
                              </span>
                            )}
                          </div>

                          {currentOptionQty !== null && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                                currentOptionQty === 0
                                  ? 'bg-rose-100 text-rose-800'
                                  : currentOptionQty <= 5
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {currentOptionQty} in stock now
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Financial Summary */}
                  <dl className="mt-5 space-y-2.5 rounded-xl border border-border bg-background/70 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-ink-secondary">
                        Items Subtotal ({order.quantity} &times; {formatBdt(order.unitPrice, 'fixed')})
                      </dt>
                      <dd className="font-bold tabular-nums text-ink-primary">
                        {formatBdt(itemSubtotal, 'fixed')}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-ink-secondary">
                        Delivery Charge{' '}
                        {order.deliveryZone && (
                          <span className="ml-1 rounded bg-surface-warm px-1.5 py-0.5 text-[10px] font-semibold text-ink-primary">
                            {order.deliveryZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}
                          </span>
                        )}
                      </dt>
                      <dd className="font-bold tabular-nums text-ink-primary">
                        {formatBdt(deliveryFee, 'fixed')}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-2.5 text-sm">
                      <dt className="font-extrabold text-ink-primary">Total Payable</dt>
                      <dd className="text-base font-extrabold tabular-nums text-brand-primary">
                        {formatBdt(order.totalAmount, 'fixed')}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* Courier & Tracking Timeline */}
              <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                    <Truck className="h-4 w-4 text-brand-primary" />
                    Courier &amp; Webhook Tracking
                  </h2>
                  {isDispatched && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      Synced automatically via courier webhook
                    </span>
                  )}
                </div>

                <div className="p-5">
                  {order.trackingCode || shipment ? (
                    <div className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border border-border bg-background p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                            Courier Provider
                          </p>
                          <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-brand-primary">
                            <PackageCheck className="h-4 w-4" />
                            {order.courierProvider || shipment?.provider || 'Courier'}
                          </p>
                        </div>

                        <div className="rounded-lg border border-border bg-background p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                            Tracking Code
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <p className="truncate font-mono text-xs font-bold text-ink-primary">
                              {order.trackingCode || shipment?.trackingCode || '—'}
                            </p>
                            {(order.trackingCode || shipment?.trackingCode) && (
                              <button
                                type="button"
                                onClick={() =>
                                  copyText('tracking', order.trackingCode || shipment?.trackingCode)
                                }
                                className="rounded p-1 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                              >
                                {copiedKey === 'tracking' ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="rounded-lg border border-border bg-background p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                            Live Courier Status
                          </p>
                          <p className="mt-1 text-xs font-bold capitalize text-ink-primary">
                            {String(order.courierStatus || shipment?.status || 'dispatched').replace(
                              /_/g,
                              ' '
                            )}
                          </p>
                        </div>
                      </div>

                      {shipment?.statusHistory?.length > 0 && (
                        <div className="space-y-2 border-t border-border pt-4">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                            Shipment Timeline
                          </p>
                          <ol className="space-y-2.5 pl-1">
                            {shipment.statusHistory.map((step: any, idx: number) => (
                              <li key={idx} className="flex items-start gap-3 text-xs">
                                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-primary ring-4 ring-emerald-50" />
                                <div className="min-w-0 flex-1">
                                  <p className="font-bold capitalize text-ink-primary">
                                    {String(step.status || '').replace(/_/g, ' ')}
                                  </p>
                                  {step.message && (
                                    <p className="text-[11px] text-ink-secondary">{step.message}</p>
                                  )}
                                  {step.timestamp && (
                                    <p className="mt-0.5 text-[10px] text-ink-secondary/80">
                                      {new Date(step.timestamp).toLocaleString('en-BD')}
                                    </p>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-border bg-background/60 p-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-bold text-ink-primary">Not dispatched yet</p>
                        <p className="mt-0.5 text-[11px] text-ink-secondary">
                          Book a Steadfast or Pathao shipment to generate a tracking code and enable automatic webhook status updates.
                        </p>
                      </div>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => setDispatchOpen(true)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-secondary"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          Dispatch Now
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* Notes Card */}
              {order.notes && (
                <section className="rounded-xl border border-border bg-surface p-5 shadow-sm">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                    <FileText className="h-4 w-4 text-brand-primary" />
                    Order Notes
                  </h2>
                  <p className="mt-2 whitespace-pre-line rounded-lg bg-background p-3.5 text-xs leading-relaxed text-ink-secondary">
                    {order.notes}
                  </p>
                </section>
              )}
            </div>

            {/* RIGHT COLUMN (4 cols): Customer + Payment + Status Control */}
            <aside className="space-y-5 lg:col-span-4">
              {/* Customer & Delivery Address */}
              <section className="rounded-xl border border-border bg-surface p-5 shadow-sm">
                <h2 className="flex items-center gap-2 border-b border-border pb-3 text-sm font-bold text-ink-primary">
                  <User className="h-4 w-4 text-brand-primary" />
                  Customer &amp; Delivery Details
                </h2>

                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                      Full Name
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-ink-primary">{order.customerName}</p>
                  </div>

                  <div className="space-y-1.5">
                    <a
                      href={`tel:${String(order.customerPhone || '').replace(/[^+\d]/g, '')}`}
                      className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 font-semibold text-brand-primary hover:border-brand-primary"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      <span>{order.customerPhone}</span>
                    </a>

                    {order.customerEmail && (
                      <a
                        href={`mailto:${order.customerEmail}`}
                        className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 font-medium text-ink-primary hover:border-brand-primary"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                        <span className="truncate">{order.customerEmail}</span>
                      </a>
                    )}
                  </div>

                  <div className="rounded-lg border border-border bg-background p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                      <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                      Delivery Address
                    </p>
                    <p className="mt-1.5 leading-relaxed text-ink-primary">{order.customerAddress}</p>
                    <p className="mt-1 text-[11px] font-semibold text-ink-secondary">
                      {[order.customerArea || order.customerDistrict, order.customerDivision]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                </div>
              </section>

              {/* Payment Summary Card */}
              <section className="rounded-xl border border-border bg-surface p-5 shadow-sm">
                <h2 className="flex items-center gap-2 border-b border-border pb-3 text-sm font-bold text-ink-primary">
                  <Banknote className="h-4 w-4 text-brand-primary" />
                  Payment Information
                </h2>

                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Method</dt>
                    <dd
                      className={`rounded px-2 py-0.5 font-bold uppercase ${
                        order.paymentMethod === 'bkash'
                          ? 'bg-[#e2136e]/10 text-[#e2136e]'
                          : 'bg-surface-warm text-ink-primary'
                      }`}
                    >
                      {order.paymentMethod === 'cod'
                        ? 'Cash on Delivery (COD)'
                        : order.paymentMethod === 'bkash'
                        ? 'bKash (Mobile Banking)'
                        : 'Paid'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Total Amount</dt>
                    <dd className="font-bold tabular-nums text-ink-primary">
                      {formatBdt(order.totalAmount, 'fixed')}
                    </dd>
                  </div>
                  {order.paymentMethod === 'bkash' && order.bkashDetails?.amount > 0 && (
                    <div className="flex items-center justify-between">
                      <dt className="text-ink-secondary">Paid via bKash</dt>
                      <dd className="font-bold tabular-nums text-[#e2136e]">
                        -{formatBdt(order.bkashDetails.amount, 'fixed')}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">COD Collectible</dt>
                    <dd className="font-extrabold tabular-nums text-brand-primary">
                      {formatBdt(
                        order.paymentMethod === 'bkash' && order.bkashDetails
                          ? Math.max(0, (Number(order.totalAmount) || 0) - (Number(order.bkashDetails.amount) || 0))
                          : order.codAmount,
                        'fixed'
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-border/70 pt-2">
                    <dt className="text-ink-secondary">Parcel Weight</dt>
                    <dd className="font-semibold tabular-nums text-ink-primary">
                      {order.weightKg ?? 0.5} kg
                    </dd>
                  </div>
                  {order.deliveryZone && (
                    <div className="flex items-center justify-between">
                      <dt className="text-ink-secondary">Delivery Zone</dt>
                      <dd className="font-semibold text-ink-primary">
                        {order.deliveryZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}
                      </dd>
                    </div>
                  )}
                </dl>

                {order.paymentMethod === 'bkash' && order.bkashDetails && (
                  <div className="mt-4 space-y-3 rounded-lg border border-[#e2136e]/25 bg-[#fdf2f7] p-3.5 text-xs">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#e2136e]">
                      bKash Payment Verification
                    </p>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink-secondary">Sender Number</span>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`tel:${String(order.bkashDetails.senderNumber || '').replace(/[^+\d]/g, '')}`}
                            className="font-mono font-bold text-ink-primary hover:text-[#e2136e]"
                          >
                            {order.bkashDetails.senderNumber}
                          </a>
                          <button
                            type="button"
                            onClick={() => copyText('bkashPhone', order.bkashDetails.senderNumber)}
                            title="Copy bKash number"
                            className="rounded p-1 text-ink-secondary hover:bg-white hover:text-ink-primary"
                          >
                            {copiedKey === 'bkashPhone' ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink-secondary">Amount Paid</span>
                        <span className="font-extrabold tabular-nums text-[#e2136e]">
                          {formatBdt(order.bkashDetails.amount, 'fixed')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink-secondary">Transaction ID</span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-white px-2 py-0.5 font-mono font-extrabold text-ink-primary">
                            {order.bkashDetails.transactionId}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('bkashTrx', order.bkashDetails.transactionId)}
                            title="Copy Transaction ID"
                            className="rounded p-1 text-ink-secondary hover:bg-white hover:text-ink-primary"
                          >
                            {copiedKey === 'bkashTrx' ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {order.bkashDetails.screenshotUrl && (
                      <div className="border-t border-[#e2136e]/15 pt-3">
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                          Payment Screenshot
                        </p>
                        <a
                          href={resolveAssetUrl(order.bkashDetails.screenshotUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group relative block overflow-hidden rounded-md border border-[#e2136e]/25 bg-white"
                        >
                          <img
                            src={resolveAssetUrl(order.bkashDetails.screenshotUrl)}
                            alt="bKash payment screenshot"
                            className="max-h-56 w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                          />
                          <span className="flex items-center justify-center gap-1 border-t border-border bg-white/95 py-1.5 text-[11px] font-bold text-[#e2136e]">
                            Open Full Screenshot
                            <ExternalLink className="h-3 w-3" />
                          </span>
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Order Status Control */}
              <section className="rounded-xl border border-border bg-surface p-5 shadow-sm">
                <h2 className="border-b border-border pb-3 text-sm font-bold text-ink-primary">
                  Order Status
                </h2>

                {isLocked ? (
                  <div className="mt-4 space-y-2.5">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold capitalize ${
                        ORDER_STATUS_STYLE[order.status] || 'border-border bg-background'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      {order.status}
                    </div>
                    <p className="text-[11px] leading-relaxed text-ink-secondary">
                      {isDispatched
                        ? 'This order has been dispatched via courier. Manual status changes and re-dispatching are locked—status updates automatically from the courier webhook.'
                        : 'This order is cancelled and can no longer be edited or dispatched.'}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    <ScrollableSelect
                      value={order.status}
                      onValueChange={(val) => void updateStatus(val)}
                      buttonClassName={`min-h-[38px] text-xs font-bold capitalize ${
                        ORDER_STATUS_STYLE[order.status] || 'border-border bg-background'
                      }`}
                      options={[
                        { value: 'pending', label: 'Pending' },
                        { value: 'confirmed', label: 'Confirmed' },
                        { value: 'packed', label: 'Packed' },
                        { value: 'cancelled', label: 'Cancelled' },
                      ]}
                    />
                    <p className="text-[11px] text-ink-secondary">
                      Update internal preparation status before handing off to courier. Once dispatched, status syncs automatically via webhook.
                    </p>
                  </div>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>

      {dispatchOpen && order && (
        <OrderDispatchModal
          order={order}
          provider={dispatchProvider}
          setProvider={setDispatchProvider}
          busy={busy}
          onConfirm={() => void confirmDispatch()}
          onClose={() => setDispatchOpen(false)}
        />
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Order?"
        description={`This permanently removes order ${order?.orderNumber || ''} from the system.`}
        confirmLabel="Delete Order"
        tone="danger"
        onConfirm={() => void deleteOrder()}
        onCancel={() => setDeleteOpen(false)}
      />
    </PortalShell>
  );
}
