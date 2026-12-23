'use client';

import { Boxes, Pipette, Plus, Trash2 } from 'lucide-react';
import { ScrollableSelect } from '../ScrollableSelect';

export type StockOptionType =
  | 'simple'
  | 'size'
  | 'color'
  | 'size_color'
  | 'weight'
  | 'weight_color'
  | 'year'
  | 'year_color'
  | 'volume'
  | 'pack'
  | 'custom';

export interface StockVariantDraft {
  _id?: string;
  label: string;
  color: string;
  quantity: string;
}

export const STOCK_OPTION_CHOICES: {
  value: StockOptionType;
  label: string;
  placeholder: string;
  hasColor: boolean;
  isColorOnly?: boolean;
  primaryLabel: string;
}[] = [
  { value: 'simple', label: 'Standard (Single Stock)', placeholder: '', hasColor: false, primaryLabel: 'Value' },
  { value: 'size', label: 'Size', placeholder: 'e.g. XL, 42', hasColor: false, primaryLabel: 'Size' },
  { value: 'color', label: 'Color Only', placeholder: '#0F3D2E or rgba(...)', hasColor: false, isColorOnly: true, primaryLabel: 'Color' },
  { value: 'size_color', label: 'Size + Color', placeholder: 'e.g. XL', hasColor: true, primaryLabel: 'Size' },
  { value: 'weight', label: 'Weight', placeholder: 'e.g. 50kg', hasColor: false, primaryLabel: 'Weight' },
  { value: 'weight_color', label: 'Weight + Color', placeholder: 'e.g. 1kg', hasColor: true, primaryLabel: 'Weight' },
  { value: 'year', label: 'Year', placeholder: 'e.g. 2025', hasColor: false, primaryLabel: 'Year' },
  { value: 'year_color', label: 'Year + Color', placeholder: 'e.g. 2025', hasColor: true, primaryLabel: 'Year' },
  { value: 'volume', label: 'Volume / Capacity', placeholder: 'e.g. 500ml', hasColor: false, primaryLabel: 'Volume' },
  { value: 'pack', label: 'Pack / Set', placeholder: 'e.g. Pack of 3', hasColor: false, primaryLabel: 'Pack' },
  { value: 'custom', label: 'Custom Option', placeholder: 'e.g. 128GB', hasColor: false, primaryLabel: 'Option' },
];

const HEX_SHORT_RE = /^#([0-9a-fA-F]{3})$/;
const HEX_FULL_RE = /^#([0-9a-fA-F]{6})$/;
const HEX_ALPHA_RE = /^#([0-9a-fA-F]{8})$/;
const RGB_RE =
  /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/i;

export function isValidCssColorValue(raw: string): boolean {
  const v = raw.trim();
  if (!v) return false;
  if (HEX_SHORT_RE.test(v) || HEX_FULL_RE.test(v) || HEX_ALPHA_RE.test(v)) return true;
  const rgbMatch = v.match(RGB_RE);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    return r >= 0 && r <= 255 && g >= 0 && g <= 255 && b >= 0 && b <= 255;
  }
  return /^[a-zA-Z]{3,24}$/.test(v);
}

function toPickerHex(raw: string): string {
  const v = raw.trim();
  if (HEX_FULL_RE.test(v)) return v.toLowerCase();
  if (HEX_ALPHA_RE.test(v)) return v.slice(0, 7).toLowerCase();
  const shortMatch = v.match(HEX_SHORT_RE);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const rgbMatch = v.match(RGB_RE);
  if (rgbMatch) {
    const clampHex = (n: number) =>
      Math.max(0, Math.min(255, Math.round(n)))
        .toString(16)
        .padStart(2, '0');
    return `#${clampHex(Number(rgbMatch[1]))}${clampHex(Number(rgbMatch[2]))}${clampHex(
      Number(rgbMatch[3])
    )}`;
  }
  return '#0f3d2e';
}

function ColorSwatchInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
}) {
  const valid = isValidCssColorValue(value);
  const pickerHex = toPickerHex(value);

  return (
    <div>
      <label className="block text-[10px] font-semibold text-ink-secondary">{label} *</label>
      <div className="mt-0.5 flex items-center gap-1.5">
        <label
          title="Click to pick a color"
          className="relative flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded border border-border shadow-inner transition-transform hover:scale-105"
          style={
            valid
              ? { backgroundColor: value.trim() }
              : {
                  background:
                    'conic-gradient(from 0deg, #ef4444, #f59e0b, #eab308, #22c55e, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                }
          }
        >
          <input
            type="color"
            aria-label="Color picker"
            value={pickerHex}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          {!valid && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-ink-primary shadow-sm">
              <Pipette className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
        </label>
        <input
          type="text"
          required
          placeholder="#0F3D2E or rgba(15,61,46,1)"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`min-h-[34px] w-full min-w-0 flex-1 rounded border bg-surface px-2 font-mono text-[11px] text-ink-primary focus:outline-none ${
            value.trim() && !valid
              ? 'border-rose-400 focus:border-rose-500'
              : 'border-border focus:border-brand-primary'
          }`}
        />
      </div>
    </div>
  );
}

export function isStockVariantRowComplete(
  row: StockVariantDraft,
  stockOptionType: StockOptionType
): boolean {
  if (row.quantity === '' || Number.isNaN(Number(row.quantity)) || Number(row.quantity) < 0) {
    return false;
  }
  if (stockOptionType === 'color') {
    return isValidCssColorValue(row.label);
  }
  if (!row.label.trim()) return false;
  const needsColor =
    stockOptionType === 'size_color' ||
    stockOptionType === 'weight_color' ||
    stockOptionType === 'year_color';
  if (needsColor && !isValidCssColorValue(row.color)) {
    return false;
  }
  return true;
}

export function ProductFormStockSection({
  stockOptionType,
  setStockOptionType,
  stockVariants,
  setStockVariants,
  inventoryQuantity,
  setInventoryQuantity,
}: {
  stockOptionType: StockOptionType;
  setStockOptionType: (v: StockOptionType) => void;
  stockVariants: StockVariantDraft[];
  setStockVariants: React.Dispatch<React.SetStateAction<StockVariantDraft[]>>;
  inventoryQuantity: string;
  setInventoryQuantity: (v: string) => void;
}) {
  const meta =
    STOCK_OPTION_CHOICES.find((o) => o.value === stockOptionType) || STOCK_OPTION_CHOICES[0];

  const totalUnits =
    stockOptionType === 'simple'
      ? Number(inventoryQuantity || 0)
      : stockVariants.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);

  const canAddAnother =
    stockOptionType !== 'simple' &&
    stockVariants.every((row) => isStockVariantRowComplete(row, stockOptionType));

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="prod-stock-type"
          className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
        >
          <Boxes className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
          Stock Options *
        </label>
        <span className="rounded bg-surface-warm px-2 py-0.5 text-[10px] font-bold tabular-nums text-ink-secondary">
          Total: {Number.isFinite(totalUnits) ? totalUnits : 0}
        </span>
      </div>

      <ScrollableSelect
        id="prod-stock-type"
        value={stockOptionType}
        onValueChange={(val) => {
          const next = val as StockOptionType;
          setStockOptionType(next);
          if (next !== 'simple' && stockVariants.length === 0) {
            setStockVariants([{ label: '', color: '', quantity: '' }]);
          }
        }}
        buttonClassName="min-h-[40px] bg-background text-xs font-semibold"
        options={STOCK_OPTION_CHOICES.map((c) => ({ value: c.value, label: c.label }))}
      />

      {stockOptionType === 'simple' ? (
        <div>
          <label htmlFor="prod-qty" className="block text-xs font-semibold text-ink-primary">
            Stock Quantity *
          </label>
          <input
            id="prod-qty"
            type="number"
            min={0}
            required
            placeholder="e.g. 25"
            value={inventoryQuantity}
            onChange={(e) => setInventoryQuantity(e.target.value)}
            className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
          />
          <p className="mt-1 text-[10px] text-ink-secondary">
            Stock count is never shown to buyers. It is used internally to track inventory after delivery.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[10px] leading-snug text-ink-secondary">
            Add each available {meta.label.toLowerCase()} option with its stock count. Buyers only see available options, never exact quantities.
          </p>

          <div
            className={`space-y-2 ${
              stockVariants.length > 3
                ? meta.hasColor
                  ? 'max-h-[410px] overflow-y-auto pr-1.5'
                  : 'max-h-[250px] overflow-y-auto pr-1.5'
                : ''
            }`}
          >
          {stockVariants.map((row, idx) => (
            <div
              key={`${row._id || 'new'}-${idx}`}
              className="space-y-2 rounded-lg border border-border bg-background/70 p-2.5"
            >
              {meta.isColorOnly ? (
                <div className="grid grid-cols-[1fr_72px_32px] items-end gap-2">
                  <ColorSwatchInput
                    label="Color (Hex / RGBA)"
                    value={row.label}
                    onChange={(nextVal) =>
                      setStockVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: nextVal } : item))
                      )
                    }
                  />
                  <div>
                    <label className="block text-[10px] font-semibold text-ink-secondary">Qty *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      placeholder="0"
                      value={row.quantity}
                      onChange={(e) =>
                        setStockVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, quantity: e.target.value } : item
                          )
                        )
                      }
                      className="mt-0.5 min-h-[34px] w-full rounded border border-border bg-surface px-2 text-xs tabular-nums text-ink-primary focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label="Remove option"
                    disabled={stockVariants.length <= 1}
                    onClick={() => setStockVariants((prev) => prev.filter((_, i) => i !== idx))}
                    className="flex h-[34px] w-8 items-center justify-center rounded border border-rose-200 bg-rose-50 text-danger hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-[1fr_76px_32px] items-end gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-ink-secondary">
                        {meta.primaryLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={meta.placeholder}
                        value={row.label}
                        onChange={(e) =>
                          setStockVariants((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        className="mt-0.5 min-h-[34px] w-full rounded border border-border bg-surface px-2 text-xs text-ink-primary focus:border-brand-primary focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-ink-secondary">Qty *</label>
                      <input
                        type="number"
                        min={0}
                        required
                        placeholder="0"
                        value={row.quantity}
                        onChange={(e) =>
                          setStockVariants((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, quantity: e.target.value } : item
                            )
                          )
                        }
                        className="mt-0.5 min-h-[34px] w-full rounded border border-border bg-surface px-2 text-xs tabular-nums text-ink-primary focus:border-brand-primary focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label="Remove option"
                      disabled={stockVariants.length <= 1}
                      onClick={() => setStockVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="flex h-[34px] w-8 items-center justify-center rounded border border-rose-200 bg-rose-50 text-danger hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {meta.hasColor && (
                    <ColorSwatchInput
                      label="Color (Hex / RGBA)"
                      value={row.color}
                      onChange={(nextColor) =>
                        setStockVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, color: nextColor } : item
                          )
                        )
                      }
                    />
                  )}
                </>
              )}
            </div>
          ))}
          </div>

          <button
            type="button"
            disabled={!canAddAnother}
            onClick={() => {
              if (!canAddAnother) return;
              setStockVariants((prev) => [...prev, { label: '', color: '', quantity: '' }]);
            }}
            className="inline-flex min-h-[34px] w-full items-center justify-center gap-1 rounded-lg border border-dashed border-brand-primary/50 bg-background px-3 text-xs font-bold text-brand-primary hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-background"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add {meta.primaryLabel} Option
          </button>
        </div>
      )}
    </div>
  );
}
