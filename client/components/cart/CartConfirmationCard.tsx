'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import {
  formatCheckoutMoney,
  OrderConfirmation,
} from '@/components/checkout/CheckoutSummaryAndPayment';

export function CartConfirmationCard({
  confirmations,
  deliveryZone,
}: {
  confirmations: OrderConfirmation[];
  deliveryZone: 'inside_dhaka' | 'outside_dhaka';
}) {
  const { lang, t } = useLanguage();
  const combinedTotal = confirmations.reduce(
    (sum, o) => sum + Math.max(0, o.totalAmount - o.deliveryFee),
    0
  );
  const flatDelivery = deliveryZone === 'inside_dhaka' ? 60 : 120;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: MOTION_EASE }}
      className="mx-auto max-w-2xl rounded-lg border border-border bg-surface p-6 text-center shadow-sm sm:p-8"
    >
      <CheckCircle2 className="mx-auto h-12 w-12 text-brand-primary" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-extrabold text-ink-primary sm:text-2xl">
        {t.checkout.successTitle}
      </h1>
      <p className="mt-2 text-sm text-ink-secondary">{t.checkout.successBody}</p>

      <div className="mt-6 space-y-2.5 rounded-md border border-border bg-input p-4 text-left text-xs">
        {confirmations.map((c) => (
          <div
            key={c.orderNumber}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 last:border-b-0 last:pb-0"
          >
            <div className="min-w-0">
              <span className="font-mono text-[11px] font-bold text-brand-primary">
                {c.orderNumber}
              </span>
              <p className="truncate font-semibold text-ink-primary">
                {c.productTitle} &times;{c.quantity}
              </p>
            </div>
            <span className="font-bold tabular-nums text-ink-primary">
              {formatCheckoutMoney(Math.max(0, c.totalAmount - c.deliveryFee), lang)}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between border-t border-border pt-2">
          <span className="text-ink-secondary">{t.checkout.deliveryChargeLabel}</span>
          <span className="font-semibold text-ink-primary">
            {formatCheckoutMoney(flatDelivery, lang)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-extrabold text-ink-primary">
          <span>{t.checkout.totalPayableLabel}</span>
          <span>{formatCheckoutMoney(combinedTotal + flatDelivery, lang)}</span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/products"
          className="inline-flex min-h-[42px] items-center gap-2 rounded bg-brand-primary px-6 text-xs font-bold text-white hover:bg-brand-secondary"
        >
          {lang === 'bn' ? 'আরও পণ্য দেখুন' : 'Continue Shopping'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </motion.div>
  );
}
