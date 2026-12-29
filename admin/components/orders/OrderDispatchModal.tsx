'use client';

import { Truck, X } from 'lucide-react';
import { ScrollableSelect } from '@/components/ScrollableSelect';

export function OrderDispatchModal({
  order,
  bulkCount,
  provider,
  setProvider,
  busy,
  onConfirm,
  onClose,
}: {
  order?: any | null;
  bulkCount?: number;
  provider: 'steadfast' /* | 'pathao' */;
  setProvider: (v: 'steadfast' /* | 'pathao' */) => void;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const isBulk = !order && Boolean(bulkCount && bulkCount > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isBulk ? 'Bulk dispatch orders' : 'Dispatch order'}
    >
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
            <Truck className="h-4 w-4 text-brand-primary" />
            {isBulk
              ? `Bulk Dispatch ${bulkCount} Order${bulkCount === 1 ? '' : 's'}`
              : `Dispatch Order ${order?.orderNumber || ''}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dispatch modal"
            className="rounded p-1 text-ink-secondary hover:bg-surface-warm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isBulk ? (
          <div className="space-y-1 rounded-lg bg-background p-3 text-xs">
            <p className="font-bold text-ink-primary">
              {bulkCount} eligible undispatched order{bulkCount === 1 ? '' : 's'} will be booked with the selected courier.
            </p>
            <p className="text-ink-secondary">
              Once dispatched, order status is locked and updated automatically via the courier webhook.
            </p>
          </div>
        ) : order ? (
          <div className="space-y-1 rounded-lg bg-background p-3 text-xs">
            <p className="font-bold text-ink-primary">
              {order.customerName} ({order.customerPhone})
            </p>
            <p className="text-ink-secondary">
              {order.customerAddress}, {order.customerDistrict}
            </p>
            <p className="font-semibold text-brand-primary">
              COD: ৳
              {order.paymentMethod === 'bkash' && order.bkashDetails
                ? Math.max(0, (Number(order.totalAmount) || 0) - (Number(order.bkashDetails.amount) || 0))
                : order.codAmount}
            </p>
          </div>
        ) : null}

        <div>
          <label className="block text-xs font-semibold text-ink-primary">Courier Provider</label>
          <ScrollableSelect
            value={provider}
            onValueChange={(val) => setProvider(val as 'steadfast' /* | 'pathao' */)}
            className="mt-1.5"
            buttonClassName="min-h-[40px] bg-background text-xs font-medium"
            options={[
              { value: 'steadfast', label: 'Steadfast Courier' },
              // Pathao Courier temporarily disabled
              // { value: 'pathao', label: 'Pathao Courier' },
            ]}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-surface-warm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="rounded-lg bg-brand-primary px-5 py-2 text-xs font-bold text-white hover:bg-brand-secondary disabled:opacity-50"
          >
            {busy
              ? 'Dispatching...'
              : isBulk
              ? `Dispatch ${bulkCount} Order${bulkCount === 1 ? '' : 's'}`
              : 'Confirm & Dispatch'}
          </button>
        </div>
      </div>
    </div>
  );
}
