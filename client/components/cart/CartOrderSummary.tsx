'use client';

import Link from 'next/link';
import { Loader2, MapPin, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { CartItem } from '@/lib/cartStore';
import { localizeDistrict, useLanguage } from '@/lib/i18n';
import { formatCheckoutMoney } from '@/components/checkout/CheckoutSummaryAndPayment';

export function CartOrderSummary({
  items,
  totalCount,
  orderableCount,
  nonOrderableCount,
  pricing,
  submitting,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: {
  items: CartItem[];
  totalCount: number;
  orderableCount: number;
  nonOrderableCount: number;
  pricing: { subtotal: number; discountTotal: number; deliveryFee: number; totalPayable: number };
  submitting: boolean;
  onUpdateQuantity: (productId: string, qty: number, variantLabel?: string) => void;
  onRemoveItem: (productId: string, variantLabel?: string) => void;
  onClearCart: () => void;
}) {
  const { lang, t } = useLanguage();

  return (
    <aside className="lg:sticky lg:top-20 lg:col-span-5">
      <div className="rounded-lg border border-border bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-base font-extrabold text-ink-primary">
            {t.checkout.summaryTitle}
          </h2>
          <div className="flex items-center gap-2">
            <span className="rounded bg-surface-warm px-2 py-0.5 text-[11px] font-bold text-ink-primary">
              {lang === 'bn'
                ? `${new Intl.NumberFormat('bn-BD').format(totalCount)} টি পণ্য`
                : `${totalCount} ${totalCount === 1 ? 'Item' : 'Items'}`}
            </span>
            <button
              type="button"
              onClick={onClearCart}
              className="text-[11px] font-bold text-rose-700 hover:underline"
            >
              {lang === 'bn' ? 'সব মুছুন' : 'Clear'}
            </button>
          </div>
        </div>

        <div className="divide-y divide-border border-b border-border">
          {items.map((item) => {
            const displayTitle = lang === 'bn' && item.titleBn ? item.titleBn : item.title;
            const isFree =
              item.listingType === 'donate' ||
              (item.priceType !== 'on_request' && item.price === 0);
            const finalUnit = isFree ? 0 : Math.max(0, Number(item.price ?? 0));
            const baseUnit = isFree
              ? 0
              : item.hasDiscount && item.originalPrice != null
              ? Math.max(finalUnit, Number(item.originalPrice))
              : finalUnit;

            return (
              <div key={`${item.productId}::${item.variantLabel || ''}`} className="flex gap-3 py-3.5">
                <Link
                  href={`/products/${encodeURIComponent(item.slug)}`}
                  className="h-16 w-16 shrink-0 overflow-hidden rounded border border-border bg-input"
                >
                  <img
                    src={resolveAssetUrl(item.imageUrl)}
                    alt={displayTitle}
                    className="h-full w-full object-cover"
                  />
                </Link>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/products/${encodeURIComponent(item.slug)}`}
                      className="line-clamp-2 text-xs font-bold text-ink-primary hover:underline"
                    >
                      {displayTitle}
                    </Link>
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => onRemoveItem(item.productId, item.variantLabel)}
                      className="shrink-0 rounded p-1 text-ink-secondary hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {item.variantLabel && (
                    <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-warm px-1.5 py-0.5 text-[10px] font-semibold text-ink-primary">
                      {item.variantColor && (
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: item.variantColor }}
                        />
                      )}
                      {item.variantLabel}
                    </span>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-ink-secondary">
                    <span className={item.isOfficial ? 'font-bold text-ink-primary' : 'font-medium'}>
                      {item.sellerName}
                    </span>
                    {item.locationDistrict && (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                        {localizeDistrict(item.locationDistrict, lang)}
                      </span>
                    )}
                  </div>

                  {!item.canOrderOnline && (
                    <p className="text-[10px] font-semibold text-amber-800">
                      {lang === 'bn'
                        ? 'সরাসরি বিক্রেতার সাথে যোগাযোগ করুন (অনলাইন COD নয়)'
                        : 'Direct seller item (not included in COD checkout)'}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="inline-flex items-center rounded border border-border bg-input">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => onUpdateQuantity(item.productId, item.quantity - 1, item.variantLabel)}
                        className="flex h-6 w-6 items-center justify-center text-ink-primary hover:bg-surface-warm"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <span className="min-w-[1.5rem] text-center text-[11px] font-bold tabular-nums text-ink-primary">
                        {lang === 'bn'
                          ? new Intl.NumberFormat('bn-BD').format(item.quantity)
                          : item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => onUpdateQuantity(item.productId, item.quantity + 1, item.variantLabel)}
                        className="flex h-6 w-6 items-center justify-center text-ink-primary hover:bg-surface-warm"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      {item.hasDiscount && baseUnit > finalUnit && (
                        <span className="text-[10px] tabular-nums text-ink-secondary line-through">
                          {formatCheckoutMoney(baseUnit * item.quantity, lang)}
                        </span>
                      )}
                      <span className="text-xs font-extrabold tabular-nums text-ink-primary">
                        {isFree
                          ? lang === 'bn'
                            ? 'বিনামূল্যে'
                            : 'Free'
                          : item.priceType === 'on_request'
                          ? lang === 'bn'
                            ? 'আলোচনা'
                            : 'On req.'
                          : formatCheckoutMoney(finalUnit * item.quantity, lang)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {nonOrderableCount > 0 && orderableCount > 0 && (
          <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
            {lang === 'bn'
              ? `শুধুমাত্র ${new Intl.NumberFormat('bn-BD').format(orderableCount)}টি DeyNey Official পণ্য এই অর্ডারে যুক্ত হবে।`
              : `Only ${orderableCount} DeyNey Official item(s) will be placed in this COD order.`}
          </p>
        )}

        <dl className="mt-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <dt className="font-medium text-ink-secondary">{t.checkout.subtotalLabel}</dt>
            <dd className="font-bold tabular-nums text-ink-primary">
              {formatCheckoutMoney(pricing.subtotal, lang)}
            </dd>
          </div>

          {pricing.discountTotal > 0 && (
            <div className="flex items-center justify-between">
              <dt className="font-medium text-ink-secondary">{t.checkout.totalDiscountLabel}</dt>
              <dd className="font-bold tabular-nums text-[#19191a]">
                -{formatCheckoutMoney(pricing.discountTotal, lang)}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between">
            <dt className="font-medium text-ink-secondary">{t.checkout.deliveryChargeLabel}</dt>
            <dd className="font-bold tabular-nums text-ink-primary">
              {formatCheckoutMoney(pricing.deliveryFee, lang)}
            </dd>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
            <dt className="font-extrabold text-ink-primary">{t.checkout.totalPayableLabel}</dt>
            <dd className="text-lg font-extrabold tabular-nums text-ink-primary">
              {formatCheckoutMoney(pricing.totalPayable, lang)}
            </dd>
          </div>
        </dl>

        <button
          type="submit"
          disabled={submitting || orderableCount === 0}
          className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary px-6 text-sm font-bold text-[#fafafa] shadow-sm transition-colors hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          )}
          {submitting ? t.checkout.confirmingBtn : t.checkout.confirmBtn}
        </button>
      </div>
    </aside>
  );
}
