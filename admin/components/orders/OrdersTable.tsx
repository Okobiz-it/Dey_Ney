'use client';

import { useRouter } from 'next/navigation';
import { Lock, MapPin, PackageCheck, PackageX, Trash2, Truck } from 'lucide-react';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { formatBdt, resolveAssetUrl } from '@/lib/api';

const ORDER_STATUS_STYLE: Record<string, string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  confirmed: 'border-sky-200 bg-sky-50 text-sky-800',
  packed: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  dispatched: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  delivered: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  cancelled: 'border-rose-200 bg-rose-50 text-rose-800',
};

export function isOrderDispatchedOrLocked(order: any): boolean {
  return Boolean(
    order?.courierShipmentId ||
      order?.trackingCode ||
      ['dispatched', 'delivered', 'cancelled'].includes(order?.status)
  );
}

export function isOrderDispatched(order: any): boolean {
  return Boolean(
    order?.courierShipmentId ||
      order?.trackingCode ||
      order?.status === 'dispatched' ||
      order?.status === 'delivered'
  );
}

function getSteadfastLiveTrackingUrl(trackingCode?: string | null): string {
  return `https://steadfast.com.bd/t/${encodeURIComponent(String(trackingCode || '').trim())}`;
}

export function OrdersTable({
  orders,
  selectableOrdersCount,
  visibleSelectedIds,
  allVisibleSelected,
  busy,
  onToggleSelectAll,
  onToggleSelectOne,
  onUpdateStatus,
  onDispatch,
  onRemoveParcel,
  onDelete,
}: {
  orders: any[];
  selectableOrdersCount: number;
  visibleSelectedIds: string[];
  allVisibleSelected: boolean;
  busy: boolean;
  onToggleSelectAll: () => void;
  onToggleSelectOne: (id: string) => void;
  onUpdateStatus: (id: string, status: string) => void;
  onDispatch: (order: any) => void;
  onRemoveParcel: (order: any) => void;
  onDelete: (id: string) => void;
}) {
  const router = useRouter();

  return (
    <div className="portal-table-wrap rounded-xl border border-border bg-surface shadow-sm">
      <table className="w-full min-w-[880px] text-left text-xs">
        <thead>
          <tr className="whitespace-nowrap border-b border-border text-ink-secondary">
            <th scope="col" className="w-11 p-3.5">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                disabled={selectableOrdersCount === 0}
                onChange={onToggleSelectAll}
                aria-label="Select all eligible orders on this page"
                title={
                  selectableOrdersCount === 0
                    ? 'All orders on this page are already dispatched'
                    : 'Select all non-dispatched orders on this page'
                }
                className="h-4 w-4 cursor-pointer rounded accent-brand-primary disabled:cursor-not-allowed disabled:opacity-40"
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
              const dispatched = isOrderDispatched(o);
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
                  <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={dispatched}
                      onChange={() => onToggleSelectOne(o._id)}
                      aria-label={
                        dispatched
                          ? `Order ${o.orderNumber} is already dispatched and cannot be selected`
                          : `Select order ${o.orderNumber}`
                      }
                      title={dispatched ? 'Already dispatched — cannot be re-selected' : undefined}
                      className="h-4 w-4 cursor-pointer rounded accent-brand-primary disabled:cursor-not-allowed disabled:opacity-35"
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
                        {dispatched && (
                          <p className="text-[10px] text-ink-secondary">Auto via webhook</p>
                        )}
                      </div>
                    ) : (
                      <ScrollableSelect
                        value={o.status}
                        onValueChange={(val) => onUpdateStatus(o._id, val)}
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
                          onClick={() => onDispatch(o)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-brand-primary hover:bg-emerald-100"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          Dispatch Courier
                        </button>
                      ) : (
                        o.trackingCode && (
                          <a
                            href={getSteadfastLiveTrackingUrl(o.trackingCode)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-800 transition-colors hover:bg-sky-100"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            Live Location
                          </a>
                        )
                      )}

                      {dispatched ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onRemoveParcel(o)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-danger hover:bg-rose-600 hover:text-white disabled:opacity-50"
                        >
                          <PackageX className="h-3.5 w-3.5" />
                          Remove Parcel
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDelete(o._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-danger hover:bg-rose-600 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
