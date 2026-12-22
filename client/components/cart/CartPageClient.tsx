'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { apiFetch, BD_DIVISIONS, BD_DIVISION_NAMES, resolveAssetUrl } from '@/lib/api';
import { useCart } from '@/lib/cartStore';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import {
  CheckoutPaymentSection,
  formatCheckoutMoney,
  OrderConfirmation,
} from '@/components/checkout/CheckoutSummaryAndPayment';

export function CartPageClient() {
  const router = useRouter();
  const { items, totalCount, hydrated, removeItem, updateQuantity, clearCart } = useCart();
  const { lang, t } = useLanguage();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerDivision, setCustomerDivision] = useState('Dhaka');
  const [customerArea, setCustomerArea] = useState('Dhaka');
  const [customerAddress, setCustomerAddress] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<'inside_dhaka' | 'outside_dhaka'>('inside_dhaka');
  const [sslHint, setSslHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmations, setConfirmations] = useState<OrderConfirmation[]>([]);

  const orderableItems = useMemo(() => items.filter((i) => i.canOrderOnline), [items]);
  const nonOrderableItems = useMemo(() => items.filter((i) => !i.canOrderOnline), [items]);

  const pricing = useMemo(() => {
    let subtotal = 0;
    let discountTotal = 0;
    for (const item of orderableItems) {
      const isFree =
        item.listingType === 'donate' || (item.priceType !== 'on_request' && item.price === 0);
      const finalUnit = isFree ? 0 : Math.max(0, Number(item.price ?? 0));
      const baseUnit = isFree
        ? 0
        : item.hasDiscount && item.originalPrice != null
        ? Math.max(finalUnit, Number(item.originalPrice))
        : finalUnit;
      subtotal += baseUnit * item.quantity;
      discountTotal += Math.max(0, (baseUnit - finalUnit) * item.quantity);
    }
    const deliveryFee = orderableItems.length > 0 ? (deliveryZone === 'inside_dhaka' ? 60 : 120) : 0;
    const totalPayable = Math.max(0, subtotal - discountTotal + deliveryFee);
    return { subtotal, discountTotal, deliveryFee, totalPayable };
  }, [orderableItems, deliveryZone]);

  const handlePlaceCartOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (orderableItems.length === 0) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনলাইন অর্ডারের জন্য কার্টে অন্তত একটি DeyNey Official পণ্য থাকতে হবে।'
          : 'Your cart needs at least one orderable DeyNey Official item to place a COD order.'
      );
      return;
    }

    setSubmitting(true);
    const created: OrderConfirmation[] = [];
    const orderedIds: string[] = [];
    try {
      for (const item of orderableItems) {
        const res = await apiFetch<OrderConfirmation>('/orders/public', {
          method: 'POST',
          body: JSON.stringify({
            productId: item.productId,
            quantity: item.quantity,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            customerEmail: customerEmail.trim() || undefined,
            customerDivision,
            customerArea,
            customerAddress: customerAddress.trim(),
            deliveryZone,
          }),
        });
        created.push(res.data);
        orderedIds.push(item.productId);
      }

      // Remove only the successfully ordered items from the cart
      for (const id of orderedIds) {
        removeItem(id);
      }
      setConfirmations(created);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (orderedIds.length > 0) {
        for (const id of orderedIds) removeItem(id);
      }
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmations.length > 0) {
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

  if (!hydrated) {
    return (
      <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
        {lang === 'bn' ? 'কার্ট লোড হচ্ছে...' : 'Loading cart...'}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: MOTION_EASE }}
        className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface px-4 py-16 text-center shadow-sm"
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface-warm text-brand-primary">
          <ShoppingCart className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-lg font-extrabold text-ink-primary sm:text-xl">
          {lang === 'bn' ? 'আপনার কার্টটি খালি' : 'Your cart is empty'}
        </h1>
        <p className="mt-1 max-w-sm text-xs text-ink-secondary sm:text-sm">
          {lang === 'bn'
            ? 'পণ্য ঘুরে দেখুন এবং চেকআউট করতে কার্টে পণ্য যোগ করুন।'
            : 'Browse products and add items to your cart to check out together.'}
        </p>
        <Link
          href="/products"
          className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded bg-brand-primary px-6 text-xs font-bold text-white hover:bg-brand-secondary"
        >
          {lang === 'bn' ? 'সকল পণ্য দেখুন' : 'Browse Products'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: MOTION_EASE }}
      className="space-y-5"
    >
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-border bg-surface px-3.5 text-xs font-bold text-ink-primary shadow-sm transition-colors hover:border-brand-primary hover:bg-surface-warm"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {lang === 'bn' ? 'পেছনে যান' : 'Back'}
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-md border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Close error"
            className="rounded p-0.5 hover:bg-rose-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <form onSubmit={handlePlaceCartOrder} className="grid items-start gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (7 cols): Buyer & Delivery Info + Payment Method (Matches /checkout) */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-lg border border-border bg-surface p-5 shadow-sm sm:p-6">
            <h1 className="border-b border-border pb-3 text-base font-extrabold text-ink-primary">
              {t.checkout.buyerInfoTitle}
            </h1>

            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cart-name" className="mb-1.5 block text-xs font-bold text-ink-primary">
                    {t.checkout.fullNameLabel}
                  </label>
                  <input
                    id="cart-name"
                    type="text"
                    required
                    placeholder={t.checkout.fullNamePlaceholder}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cart-phone" className="mb-1.5 block text-xs font-bold text-ink-primary">
                    {t.checkout.phoneLabel}
                  </label>
                  <input
                    id="cart-phone"
                    type="tel"
                    required
                    placeholder={t.checkout.phonePlaceholder}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cart-email" className="mb-1.5 block text-xs font-bold text-ink-primary">
                  {t.checkout.emailLabel}
                </label>
                <input
                  id="cart-email"
                  type="email"
                  placeholder={t.checkout.emailPlaceholder}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cart-division" className="mb-1.5 block text-xs font-bold text-ink-primary">
                    {t.checkout.divisionLabel}
                  </label>
                  <ScrollableSelect
                    id="cart-division"
                    value={customerDivision}
                    onValueChange={(nextDiv) => {
                      setCustomerDivision(nextDiv);
                      const firstArea = (BD_DIVISIONS[nextDiv] || ['Dhaka'])[0];
                      setCustomerArea(firstArea);
                      setDeliveryZone(
                        nextDiv === 'Dhaka' && firstArea === 'Dhaka'
                          ? 'inside_dhaka'
                          : 'outside_dhaka'
                      );
                    }}
                    buttonClassName="rounded-md bg-input py-2.5 px-3.5 text-sm"
                    options={BD_DIVISION_NAMES.map((div) => ({
                      value: div,
                      label: localizeDivision(div, lang),
                    }))}
                  />
                </div>
                <div>
                  <label htmlFor="cart-area" className="mb-1.5 block text-xs font-bold text-ink-primary">
                    {t.checkout.districtAreaLabel}
                  </label>
                  <ScrollableSelect
                    id="cart-area"
                    value={customerArea}
                    onValueChange={(nextArea) => {
                      setCustomerArea(nextArea);
                      setDeliveryZone(
                        customerDivision === 'Dhaka' && nextArea === 'Dhaka'
                          ? 'inside_dhaka'
                          : 'outside_dhaka'
                      );
                    }}
                    buttonClassName="rounded-md bg-input py-2.5 px-3.5 text-sm"
                    options={(BD_DIVISIONS[customerDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                      value: d,
                      label: localizeDistrict(d, lang),
                    }))}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cart-address" className="mb-1.5 block text-xs font-bold text-ink-primary">
                  {t.checkout.addressLabel}
                </label>
                <textarea
                  id="cart-address"
                  rows={3}
                  required
                  placeholder={t.checkout.addressPlaceholder}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-ink-primary">{t.checkout.deliveryZoneTitle}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={!(customerDivision === 'Dhaka' && customerArea === 'Dhaka')}
                    onClick={() => setDeliveryZone('inside_dhaka')}
                    className={`flex items-center justify-between rounded-md border px-4 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                      deliveryZone === 'inside_dhaka'
                        ? 'border-brand-primary bg-surface-warm ring-1 ring-brand-primary'
                        : 'border-border bg-input hover:border-[#989a9e]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-ink-primary">
                      <Truck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                      {t.checkout.insideDhaka}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums text-ink-primary">
                      {lang === 'bn' ? '৳৬০' : '৳60'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={customerDivision === 'Dhaka' && customerArea === 'Dhaka'}
                    onClick={() => setDeliveryZone('outside_dhaka')}
                    className={`flex items-center justify-between rounded-md border px-4 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                      deliveryZone === 'outside_dhaka'
                        ? 'border-brand-primary bg-surface-warm ring-1 ring-brand-primary'
                        : 'border-border bg-input hover:border-[#989a9e]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-ink-primary">
                      <Truck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                      {t.checkout.outsideDhaka}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums text-ink-primary">
                      {lang === 'bn' ? '৳১২০' : '৳120'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          <CheckoutPaymentSection sslHint={sslHint} setSslHint={setSslHint} />
        </div>

        {/* RIGHT COLUMN (5 cols): Order Summary with ALL Cart Products */}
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
                  onClick={clearCart}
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
                  <div key={item.productId} className="flex gap-3 py-3.5">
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
                          onClick={() => removeItem(item.productId)}
                          className="shrink-0 rounded p-1 text-ink-secondary hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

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
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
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
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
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

            {nonOrderableItems.length > 0 && orderableItems.length > 0 && (
              <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                {lang === 'bn'
                  ? `শুধুমাত্র ${new Intl.NumberFormat('bn-BD').format(orderableItems.length)}টি DeyNey Official পণ্য এই অর্ডারে যুক্ত হবে।`
                  : `Only ${orderableItems.length} DeyNey Official item(s) will be placed in this COD order.`}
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
              disabled={submitting || orderableItems.length === 0}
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
      </form>
    </motion.div>
  );
}
