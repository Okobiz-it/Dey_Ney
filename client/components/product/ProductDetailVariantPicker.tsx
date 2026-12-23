'use client';

import { Check } from 'lucide-react';
import { PublicStockVariant, StockOptionType } from '@/types/marketplace';

function getPrimaryHeading(type: StockOptionType | undefined, lang: 'bn' | 'en'): string {
  switch (type) {
    case 'size':
    case 'size_color':
      return lang === 'bn' ? 'সাইজ বেছে নিন' : 'Select Size';
    case 'weight':
    case 'weight_color':
      return lang === 'bn' ? 'পরিমাণ / ওজন বেছে নিন' : 'Select Weight';
    case 'year':
    case 'year_color':
      return lang === 'bn' ? 'সাল বেছে নিন' : 'Select Year';
    case 'volume':
      return lang === 'bn' ? 'পরিমাণ বেছে নিন' : 'Select Volume';
    case 'pack':
      return lang === 'bn' ? 'প্যাক বেছে নিন' : 'Select Pack';
    default:
      return lang === 'bn' ? 'অপশন বেছে নিন' : 'Select Option';
  }
}

/**
 * Returns true if the given CSS hex/rgb/rgba color is perceptually light
 * so we pick dark checkmarks on light swatches and white checkmarks on dark swatches.
 */
function isLightColor(raw: string): boolean {
  const v = raw.trim().toLowerCase();
  if (v === 'white' || v === 'ivory' || v === 'beige' || v === 'cream' || v === 'yellow') {
    return true;
  }
  let r = 0;
  let g = 0;
  let b = 0;
  const hex6 = v.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/);
  const hex3 = v.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  const rgb = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);

  if (hex6) {
    r = parseInt(hex6[1], 16);
    g = parseInt(hex6[2], 16);
    b = parseInt(hex6[3], 16);
  } else if (hex3) {
    r = parseInt(hex3[1] + hex3[1], 16);
    g = parseInt(hex3[2] + hex3[2], 16);
    b = parseInt(hex3[3] + hex3[3], 16);
  } else if (rgb) {
    r = Number(rgb[1]);
    g = Number(rgb[2]);
    b = Number(rgb[3]);
  } else {
    return false;
  }
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

function ColorSwatchCircle({
  color,
  selected,
  disabled,
  onClick,
}: {
  color: string;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const light = isLightColor(color);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Color ${color}${disabled ? ' (out of stock)' : ''}`}
      aria-pressed={selected}
      title={disabled ? `${color} — Out of stock` : color}
      className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all ${
        disabled
          ? 'cursor-not-allowed opacity-40 ring-1 ring-border'
          : selected
          ? 'ring-2 ring-[#f59e0b] ring-offset-2 ring-offset-surface'
          : 'ring-1 ring-[#cbd5e1] hover:ring-[#737578]'
      }`}
      style={{ backgroundColor: color.trim() }}
    >
      {selected && !disabled && (
        <Check
          className={`h-4 w-4 stroke-[3] ${light ? 'text-[#19191a]' : 'text-white'}`}
          aria-hidden="true"
        />
      )}
      {disabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'linear-gradient(135deg, transparent 46%, rgba(185,56,56,0.85) 47%, rgba(185,56,56,0.85) 53%, transparent 54%)',
          }}
        />
      )}
    </button>
  );
}

export function ProductDetailVariantPicker({
  stockOptionType,
  variants,
  selectedVariantIdx,
  onSelectVariantIdx,
  variantError,
  lang,
}: {
  stockOptionType?: StockOptionType;
  variants: PublicStockVariant[];
  selectedVariantIdx: number | null;
  onSelectVariantIdx: (idx: number) => void;
  variantError: string | null;
  lang: 'bn' | 'en';
}) {
  const isColorOnly = stockOptionType === 'color';
  const hasSecondaryColor =
    stockOptionType === 'size_color' ||
    stockOptionType === 'weight_color' ||
    stockOptionType === 'year_color';

  const selectedVariant =
    selectedVariantIdx !== null ? variants[selectedVariantIdx] || null : null;

  // Color-Only mode: pure circular swatches matching design screenshot
  if (isColorOnly) {
    return (
      <div className="space-y-2.5 border-t border-border pt-3.5">
        <span className="block text-xs font-bold text-ink-primary">
          {lang === 'bn' ? 'কালার বেছে নিন' : 'Select Color'}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {variants.map((v, idx) => (
            <ColorSwatchCircle
              key={v._id || `${v.label}-${idx}`}
              color={v.label}
              disabled={v.inStock === false}
              selected={selectedVariantIdx === idx && v.inStock !== false}
              onClick={() => onSelectVariantIdx(idx)}
            />
          ))}
        </div>
        {variantError && <p className="text-[11px] font-semibold text-rose-700">{variantError}</p>}
      </div>
    );
  }

  // Dual mode (Size+Color, Weight+Color, Year+Color): circular color swatches + primary option pills
  if (hasSecondaryColor) {
    const uniqueColors: { key: string; raw: string; anyInStock: boolean }[] = [];
    for (const v of variants) {
      const raw = (v.color || '').trim();
      if (!raw) continue;
      const k = raw.toLowerCase();
      const found = uniqueColors.find((c) => c.key === k);
      if (found) {
        if (v.inStock !== false) found.anyInStock = true;
      } else {
        uniqueColors.push({ key: k, raw, anyInStock: v.inStock !== false });
      }
    }

    const activeColorKey = (selectedVariant?.color || '').trim().toLowerCase();
    const uniqueLabels = Array.from(new Set(variants.map((v) => v.label)));

    const handlePickColor = (colorKey: string) => {
      // Keep same label if available in the newly picked color; otherwise pick first in-stock variant of that color
      const sameLabelIdx = variants.findIndex(
        (v) =>
          (v.color || '').trim().toLowerCase() === colorKey &&
          v.label === selectedVariant?.label &&
          v.inStock !== false
      );
      if (sameLabelIdx >= 0) {
        onSelectVariantIdx(sameLabelIdx);
        return;
      }
      const firstInColor = variants.findIndex(
        (v) => (v.color || '').trim().toLowerCase() === colorKey && v.inStock !== false
      );
      if (firstInColor >= 0) onSelectVariantIdx(firstInColor);
    };

    const handlePickLabel = (lbl: string) => {
      // Prefer variant matching currently active color
      if (activeColorKey) {
        const match = variants.findIndex(
          (v) =>
            v.label === lbl &&
            (v.color || '').trim().toLowerCase() === activeColorKey &&
            v.inStock !== false
        );
        if (match >= 0) {
          onSelectVariantIdx(match);
          return;
        }
      }
      const firstInLabel = variants.findIndex((v) => v.label === lbl && v.inStock !== false);
      if (firstInLabel >= 0) onSelectVariantIdx(firstInLabel);
    };

    return (
      <div className="space-y-3.5 border-t border-border pt-3.5">
        {uniqueColors.length > 0 && (
          <div className="space-y-2">
            <span className="block text-xs font-bold text-ink-primary">
              {lang === 'bn' ? 'কালার বেছে নিন' : 'Select Color'}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {uniqueColors.map((c) => (
                <ColorSwatchCircle
                  key={c.key}
                  color={c.raw}
                  disabled={!c.anyInStock}
                  selected={activeColorKey === c.key}
                  onClick={() => handlePickColor(c.key)}
                />
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <span className="block text-xs font-bold text-ink-primary">
            {getPrimaryHeading(stockOptionType, lang)}
          </span>
          <div className="flex flex-wrap gap-2">
            {uniqueLabels.map((lbl) => {
              const matchForColor = activeColorKey
                ? variants.find(
                    (v) => v.label === lbl && (v.color || '').trim().toLowerCase() === activeColorKey
                  )
                : variants.find((v) => v.label === lbl && v.inStock !== false);
              const disabled = activeColorKey
                ? !matchForColor || matchForColor.inStock === false
                : !variants.some((v) => v.label === lbl && v.inStock !== false);
              const active = selectedVariant?.label === lbl && !disabled;

              return (
                <button
                  key={lbl}
                  type="button"
                  disabled={disabled}
                  onClick={() => handlePickLabel(lbl)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-bold transition-all ${
                    disabled
                      ? 'cursor-not-allowed border-border/60 bg-background/60 text-ink-secondary/60 line-through'
                      : active
                      ? 'border-brand-primary bg-brand-primary text-[#fafafa] shadow-sm'
                      : 'border-[#989a9e]/70 bg-input text-ink-primary hover:border-brand-primary hover:bg-surface-warm'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>

        {variantError && <p className="text-[11px] font-semibold text-rose-700">{variantError}</p>}
      </div>
    );
  }

  // Standard single-dimension variant pills (size, weight, year, volume, pack, custom)
  return (
    <div className="space-y-2 border-t border-border pt-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-ink-primary">
          {getPrimaryHeading(stockOptionType, lang)}
        </span>
        {selectedVariant && (
          <span className="text-xs font-bold text-ink-primary">{selectedVariant.label}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {variants.map((v, idx) => {
          const disabled = v.inStock === false;
          const active = selectedVariantIdx === idx && !disabled;
          return (
            <button
              key={v._id || `${v.label}-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => onSelectVariantIdx(idx)}
              className={`rounded-md border px-3 py-1.5 text-xs font-bold transition-all ${
                disabled
                  ? 'cursor-not-allowed border-border/60 bg-background/60 text-ink-secondary/60 line-through'
                  : active
                  ? 'border-brand-primary bg-brand-primary text-[#fafafa] shadow-sm'
                  : 'border-[#989a9e]/70 bg-input text-ink-primary hover:border-brand-primary hover:bg-surface-warm'
              }`}
            >
              {v.label}
            </button>
          );
        })}
      </div>
      {variantError && <p className="text-[11px] font-semibold text-rose-700">{variantError}</p>}
    </div>
  );
}
