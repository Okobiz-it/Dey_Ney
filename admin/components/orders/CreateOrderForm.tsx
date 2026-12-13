'use client';

import { X } from 'lucide-react';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { BD_DISTRICTS, formatBdt } from '@/lib/api';

export interface OrderFormState {
  productId: string;
  productTitle: string;
  quantity: string;
  unitPrice: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerDistrict: string;
  paymentMethod: 'cod' | 'paid';
  codAmount: string;
  weightKg: string;
  notes: string;
}

export function CreateOrderForm({
  form,
  setForm,
  officialProducts,
  busy,
  onSubmit,
  onClose,
}: {
  form: OrderFormState;
  setForm: React.Dispatch<React.SetStateAction<OrderFormState>>;
  officialProducts: any[];
  busy: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border bg-surface p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-sm font-bold text-ink-primary">New Official Order</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-ink-secondary hover:bg-surface-warm"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-ink-primary">
            Select Official Product (Optional)
          </label>
          <ScrollableSelect
            value={form.productId}
            onValueChange={(val) => {
              const selected = officialProducts.find((p) => String(p._id) === val);
              setForm((prev) => ({
                ...prev,
                productId: val,
                productTitle: selected?.title || prev.productTitle,
                unitPrice: selected?.price ? String(selected.price) : prev.unitPrice,
              }));
            }}
            className="mt-1.5"
            buttonClassName="min-h-[40px] bg-background text-xs"
            options={[
              { value: '', label: 'Custom Item' },
              ...officialProducts.map((p) => ({
                value: p._id,
                label: `${p.title} (${formatBdt(p.price, p.priceType)})`,
              })),
            ]}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-primary">Product / Item Title *</label>
          <input
            required
            value={form.productTitle}
            onChange={(e) => setForm({ ...form, productTitle: e.target.value })}
            className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-xs"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-ink-primary">Qty *</label>
            <input
              type="number"
              min={1}
              required
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">Unit Price (৳) *</label>
            <input
              type="number"
              min={0}
              required
              value={form.unitPrice}
              onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold text-ink-primary">Customer Name *</label>
          <input
            required
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-ink-primary">Mobile (BD) *</label>
          <input
            required
            placeholder="017XXXXXXXX"
            value={form.customerPhone}
            onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
            className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-ink-primary">District *</label>
          <ScrollableSelect
            value={form.customerDistrict}
            onValueChange={(val) => setForm({ ...form, customerDistrict: val })}
            className="mt-1.5"
            buttonClassName="min-h-[40px] bg-background text-xs"
            options={BD_DISTRICTS.map((d) => ({ value: d, label: d }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-ink-primary">Payment</label>
            <ScrollableSelect
              value={form.paymentMethod}
              onValueChange={(val) => setForm({ ...form, paymentMethod: val as 'cod' | 'paid' })}
              className="mt-1.5"
              buttonClassName="min-h-[40px] bg-background px-2 text-xs"
              options={[
                { value: 'cod', label: 'COD' },
                { value: 'paid', label: 'Paid' },
              ]}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">Weight (kg)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={form.weightKg}
              onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-2 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-ink-primary">Delivery Address *</label>
          <input
            required
            value={form.customerAddress}
            onChange={(e) => setForm({ ...form, customerAddress: e.target.value })}
            className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-ink-primary">Order Notes (Optional)</label>
          <input
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-xs"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-ink-secondary"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={
            busy ||
            form.productTitle.trim().length < 2 ||
            form.customerName.trim().length < 2 ||
            !form.customerPhone.trim() ||
            form.customerAddress.trim().length < 5
          }
          className="rounded-lg bg-brand-primary px-5 py-2 text-xs font-bold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Creating...' : 'Save Order'}
        </button>
      </div>
    </form>
  );
}
