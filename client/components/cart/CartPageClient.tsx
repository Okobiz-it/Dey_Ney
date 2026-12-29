'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ShoppingCart,
  Truck,
  X,
} from 'lucide-react';
import { apiFetch, BD_DIVISIONS, BD_DIVISION_NAMES } from '@/lib/api';
import { useCart } from '@/lib/cartStore';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import {
  BkashPaymentDetails,
  CheckoutPaymentMethod,
  CheckoutPaymentSection,
  OrderConfirmation,
} from '@/components/checkout/CheckoutSummaryAndPayment';
import { CartConfirmationCard } from './CartConfirmationCard';
import { CartOrderSummary } from './CartOrderSummary';
import { LoadingSpinner } from '@/components/LoadingSpinner';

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
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>('cod');
  const [bkashDetails, setBkashDetails] = useState<BkashPaymentDetails>({
    senderNumber: '',
    amount: '',
    transactionId: '',
    screenshotUrl: '',
  });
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
          ? 'অনলাইন অর্ডারের জন্য কার্টে অন্তত একটি দেইনেই মার্ট পণ্য থাকতে হবে।'
          : 'Your cart needs at least one orderable DeyNey Mart item to place a COD order.'
      );
      return;
    }

    if (paymentMethod === 'bkash') {
      const parsedAmount = Number(bkashDetails.amount);
      if (!bkashDetails.senderNumber.trim() || !bkashDetails.transactionId.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setErrorMsg(
          lang === 'bn'
            ? 'বিকাশ পেমেন্টের জন্য মোবাইল নম্বর, টাকার পরিমাণ এবং ট্রানজেকশন আইডি পূরণ করুন।'
            : 'Please fill in your bKash mobile number, amount, and transaction ID.'
        );
        return;
      }
    }

    const bkashPayload =
      paymentMethod === 'bkash'
        ? {
            senderNumber: bkashDetails.senderNumber.trim(),
            amount: Number(bkashDetails.amount),
            transactionId: bkashDetails.transactionId.trim(),
            ...(bkashDetails.screenshotUrl.trim()
              ? { screenshotUrl: bkashDetails.screenshotUrl.trim() }
              : {}),
          }
        : undefined;

    setSubmitting(true);
    const created: OrderConfirmation[] = [];
    const orderedKeys: { id: string; variantLabel?: string }[] = [];
    try {
      for (const item of orderableItems) {
        const res = await apiFetch<OrderConfirmation>('/orders/public', {
          method: 'POST',
          body: JSON.stringify({
            productId: item.productId,
            variantId: item.variantId || undefined,
            variantLabel: item.variantLabel || undefined,
            variantColor: item.variantColor || undefined,
            quantity: item.quantity,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            customerEmail: customerEmail.trim() || undefined,
            customerDivision,
            customerArea,
            customerAddress: customerAddress.trim(),
            deliveryZone,
            paymentMethod,
            ...(bkashPayload ? { bkashDetails: bkashPayload } : {}),
          }),
        });
        created.push(res.data);
        orderedKeys.push({ id: item.productId, variantLabel: item.variantLabel });
      }
      for (const key of orderedKeys) removeItem(key.id, key.variantLabel);
      setConfirmations(created);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      for (const key of orderedKeys) removeItem(key.id, key.variantLabel);
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmations.length > 0) {
    return <CartConfirmationCard confirmations={confirmations} deliveryZone={deliveryZone} />;
  }

  if (!hydrated) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded border border-border bg-surface p-10 shadow-sm">
        <LoadingSpinner size="lg" label={lang === 'bn' ? 'কার্ট লোড হচ্ছে...' : 'Loading cart...'} />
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

          <CheckoutPaymentSection
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            bkashDetails={bkashDetails}
            setBkashDetails={setBkashDetails}
            payableTotal={pricing.totalPayable}
          />
        </div>

        <CartOrderSummary
          items={items}
          totalCount={totalCount}
          orderableCount={orderableItems.length}
          nonOrderableCount={nonOrderableItems.length}
          pricing={pricing}
          submitting={submitting}
          onUpdateQuantity={updateQuantity}
          onRemoveItem={removeItem}
          onClearCart={clearCart}
        />
      </form>
    </motion.div>
  );
}
