'use client';

import { Truck, X } from 'lucide-react';
import { ScrollableSelect } from '@/components/ScrollableSelect';

export function OrderDispatchModal({
  order,
  provider,
  setProvider,
  busy,
  onConfirm,
  onClose,
}: {
  order: any;
  provider: 'auto' | 'steadfast' | 'pathao';
  setProvider: (v: 'auto' | 'steadfast' | 'pathao') => void;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
            <Truck className="h-4 w-4 text-brand-primary" />
            Dispatch Order {order.orderNumber}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-secondary hover:bg-surface-warm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1 rounded-lg bg-background p-3 text-xs">
          <p className="font-bold text-ink-primary">
            {order.customerName} ({order.customerPhone})
          </p>
          <p className="text-ink-secondary">
            {order.customerAddress}, {order.customerDistrict}
          </p>
          <p className="font-semibold text-brand-primary">
            COD: ৳{order.codAmount} &middot; Weight: {order.weightKg}kg
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-primary">Courier Provider</label>
          <ScrollableSelect
            value={provider}
            onValueChange={(val) => setProvider(val as 'auto' | 'steadfast' | 'pathao')}
            className="mt-1.5"
            buttonClassName="min-h-[40px] bg-background text-xs font-medium"
            options={[
              { value: 'auto', label: 'Auto (Default Configured Provider)' },
              { value: 'steadfast', label: 'Steadfast Courier' },
              { value: 'pathao', label: 'Pathao Courier' },
            ]}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-ink-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="rounded-lg bg-brand-primary px-5 py-2 text-xs font-bold text-white hover:bg-brand-secondary disabled:opacity-50"
          >
            {busy ? 'Dispatching...' : 'Confirm & Dispatch'}
          </button>
        </div>
      </div>
    </div>
  );
}
