'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Minus, Plus } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { ProductImageItem } from '@/types/marketplace';
import { MOTION_EASE } from '../MotionPrimitives';
import { CheckoutPaymentMethod } from './CheckoutPaymentSection';

export {
  BKASH_MERCHANT_NUMBER,
  CheckoutPaymentSection,
  type BkashPaymentDetails,
  type CheckoutPaymentMethod,
} from './CheckoutPaymentSection';

export interface OrderConfirmation {
  orderNumber: string;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod?: CheckoutPaymentMethod;
}

export function CheckoutConfirmationCard({
  confirmation,
  productSlug,
}: {
  confirmation: OrderConfirmation;
  productSlug: string;
}) {
  const { lang, t } = useLanguage();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: MOTION_EASE }}
      className="mx-auto max-w-xl py-8"
    >
      <div className="rounded-lg border border-border bg-surface p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-border bg-surface-warm text-brand-primary">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-ink-primary">{t.checkout.successTitle}</h1>
        <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-border bg-surface-warm px-4 py-1.5 text-xs font-bold text-ink-primary">
          <span>{t.checkout.successOrderNo}:</span>
          <span className="font-mono text-sm tracking-wider">{confirmation.orderNumber}</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{t.checkout.successBody}</p>

        <div className="mt-6 space-y-2 rounded-md border border-border bg-input p-4 text-left text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">{confirmation.productTitle}</span>
            <span className="font-bold text-ink-primary">&times;{confirmation.quantity}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">{t.checkout.deliveryChargeLabel}</span>
            <span className="font-semibold text-ink-primary">
              {formatCheckoutMoney(confirmation.deliveryFee, lang)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-extrabold text-ink-primary">
            <span>{t.checkout.totalPayableLabel}</span>
            <span>{formatCheckoutMoney(confirmation.totalAmount, lang)}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={`/products/${productSlug}`}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {t.checkout.backToProduct}
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-brand-primary px-5 text-xs font-bold text-[#fafafa] hover:bg-brand-secondary"
          >
            {t.checkout.browseMore}
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

export function formatCheckoutMoney(value: number, lang: 'bn' | 'en' = 'en'): string {
  const clean = Math.max(0, Number.isFinite(value) ? value : 0);
  return `৳${new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-BD', {
    minimumFractionDigits: clean % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(clean)}`;
}

export function CheckoutOrderSummary({
  mainImage,
  displayTitle,
  displayCategory,
  quantity,
  setQuantity,
  pricing,
  submitting,
}: {
  mainImage?: ProductImageItem;
  displayTitle: string;
  displayCategory: string;
  quantity: number;
  setQuantity: React.Dispatch<React.SetStateAction<number>>;
  pricing: {
    baseUnit: number;
    finalUnit: number;
    subtotal: number;
    discountTotal: number;
    deliveryRate: number;
    deliveryFee: number;
    totalPayable: number;
  };
  submitting: boolean;
}) {
  const { lang, t } = useLanguage();

  return (
    <aside className="lg:sticky lg:top-20 lg:col-span-5">
      <div className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between border-b border-border pb-3 sm:pb-3.5">
          <h2 className="text-sm font-extrabold text-ink-primary sm:text-base">
            {t.checkout.summaryTitle}
          </h2>
          <span className="rounded bg-surface-warm px-2.5 py-1 text-xs font-bold tabular-nums text-ink-primary">
            {quantity} {t.checkout.itemUnitLabel}
          </span>
        </div>

        <div className="mt-4 flex gap-3.5 border-b border-border pb-4">
          <img
            src={resolveAssetUrl(mainImage?.variants?.thumb || mainImage?.url)}
            alt={displayTitle}
            className="h-16 w-16 shrink-0 rounded-md border border-border bg-surface-warm object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-bold text-ink-primary">{displayTitle}</p>
            <p className="mt-0.5 text-xs text-ink-secondary">{displayCategory}</p>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="inline-flex items-center rounded border border-border bg-input">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-7 w-7 items-center justify-center text-ink-primary hover:bg-surface-warm"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="min-w-[28px] text-center text-xs font-bold tabular-nums text-ink-primary">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  className="flex h-7 w-7 items-center justify-center text-ink-primary hover:bg-surface-warm"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-baseline gap-2">
                {pricing.discountTotal > 0 && (
                  <span className="text-xs font-medium tabular-nums text-ink-secondary line-through">
                    {formatCheckoutMoney(pricing.baseUnit, lang)}
                  </span>
                )}
                <span className="text-sm font-extrabold tabular-nums text-ink-primary">
                  {formatCheckoutMoney(pricing.finalUnit, lang)}
                </span>
              </div>
            </div>
          </div>
        </div>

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
          disabled={submitting}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary px-6 text-sm font-bold text-[#fafafa] shadow-sm transition-colors hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? t.checkout.confirmingBtn : t.checkout.confirmBtn}
        </button>
      </div>
    </aside>
  );
}
