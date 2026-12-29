'use client';

import {
  Banknote,
  Check,
  Copy,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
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

export function OrderDetailRightRail({
  order,
  isLocked,
  isDispatched,
  copiedKey,
  onCopy,
  onUpdateStatus,
}: {
  order: any;
  isLocked: boolean;
  isDispatched: boolean;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  onUpdateStatus: (status: string) => void;
}) {
  const codCollectible =
    order.paymentMethod === 'bkash' && order.bkashDetails
      ? Math.max(0, (Number(order.totalAmount) || 0) - (Number(order.bkashDetails.amount) || 0))
      : order.codAmount;

  return (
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
              {formatBdt(codCollectible, 'fixed')}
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
                    onClick={() => onCopy('bkashPhone', order.bkashDetails.senderNumber)}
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
                    onClick={() => onCopy('bkashTrx', order.bkashDetails.transactionId)}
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
              onValueChange={onUpdateStatus}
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
  );
}
