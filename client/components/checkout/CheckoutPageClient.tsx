'use client';

import Link from 'next/link';
import { Suspense, FormEvent, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, ShoppingBag, Truck } from 'lucide-react';
import { apiFetch, BD_DIVISIONS, BD_DIVISION_NAMES, getDiscountedPrice } from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { ProductItem } from '@/types/marketplace';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import {
  BkashPaymentDetails,
  CheckoutConfirmationCard,
  CheckoutOrderSummary,
  CheckoutPaymentMethod,
  CheckoutPaymentSection,
  OrderConfirmation,
} from './CheckoutSummaryAndPayment';

function CheckoutPageContent() {
  const searchParams = useSearchParams();
  const productSlug = searchParams.get('product') || '';
  const { lang, t } = useLanguage();

  const [product, setProduct] = useState<ProductItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [quantity, setQuantity] = useState(1);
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
  const [website, setWebsite] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProduct() {
      if (!productSlug) {
        if (active) {
          setLoading(false);
          setLoadError(true);
        }
        return;
      }
      setLoading(true);
      setLoadError(false);
      try {
        const res = await apiFetch<{ product: ProductItem }>(
          `/products/slug/${encodeURIComponent(productSlug)}`
        );
        if (!active) return;
        const p = res.data?.product;
        const isUnorderable =
          !p ||
          p.ownershipType !== 'admin' ||
          p.priceType === 'on_request' ||
          (p.listingType !== 'donate' && p.price == null) ||
          p.availability === 'out_of_stock' ||
          p.availability === 'discontinued' ||
          p.deliveryAvailable === false;
        if (isUnorderable) {
          setLoadError(true);
          setProduct(null);
        } else {
          setProduct(p);
        }
      } catch {
        if (active) {
          setLoadError(true);
          setProduct(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProduct();
    return () => {
      active = false;
    };
  }, [productSlug]);

  const divisionOptions = useMemo(
    () =>
      BD_DIVISION_NAMES.map((div) => ({
        value: div,
        label: localizeDivision(div, lang),
      })),
    [lang]
  );

  const districtOptions = useMemo(
    () =>
      (BD_DIVISIONS[customerDivision] || []).map((dist) => ({
        value: dist,
        label: localizeDistrict(dist, lang),
      })),
    [customerDivision, lang]
  );

  const pricing = useMemo(() => {
    if (!product) {
      return { baseUnit: 0, finalUnit: 0, subtotal: 0, discountTotal: 0, deliveryRate: 60, deliveryFee: 60, totalPayable: 60 };
    }
    const isFree = product.listingType === 'donate' || product.price === 0;
    const baseUnit = isFree ? 0 : Math.max(0, Number(product.price ?? 0));
    const disc = !isFree
      ? getDiscountedPrice(
          product.price,
          product.discountType,
          product.discountValue,
          product.discountPercent
        )
      : { finalPrice: 0 };
    const finalUnit = Math.max(0, Number(disc.finalPrice ?? baseUnit));
    const subtotal = baseUnit * quantity;
    const discountTotal = Math.max(0, (baseUnit - finalUnit) * quantity);
    const deliveryRate = deliveryZone === 'inside_dhaka' ? 60 : 120;
    const deliveryFee = deliveryRate;
    const totalPayable = Math.max(0, subtotal - discountTotal + deliveryFee);

    return {
      baseUnit,
      finalUnit,
      subtotal,
      discountTotal,
      deliveryRate,
      deliveryFee,
      totalPayable,
    };
  }, [product, quantity, deliveryZone]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmitError('');

    if (paymentMethod === 'bkash') {
      const parsedAmount = Number(bkashDetails.amount);
      if (!bkashDetails.senderNumber.trim() || !bkashDetails.transactionId.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setSubmitError(
          lang === 'bn'
            ? 'বিকাশ পেমেন্টের জন্য মোবাইল নম্বর, টাকার পরিমাণ এবং ট্রানজেকশন আইডি পূরণ করুন।'
            : 'Please fill in your bKash mobile number, amount, and transaction ID.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<OrderConfirmation>('/orders/public', {
        method: 'POST',
        body: JSON.stringify({
          productId: product._id,
          productSlug: product.slug,
          quantity,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          customerDivision,
          customerArea: customerArea.trim(),
          customerAddress: customerAddress.trim(),
          deliveryZone,
          paymentMethod,
          ...(paymentMethod === 'bkash'
            ? {
                bkashDetails: {
                  senderNumber: bkashDetails.senderNumber.trim(),
                  amount: Number(bkashDetails.amount),
                  transactionId: bkashDetails.transactionId.trim(),
                  ...(bkashDetails.screenshotUrl.trim()
                    ? { screenshotUrl: bkashDetails.screenshotUrl.trim() }
                    : {}),
                },
              }
            : {}),
          website,
        }),
      });
      setConfirmation(res.data);
    } catch (err) {
      setSubmitError((err as Error).message || 'Failed to place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 py-4">
        <div className="h-9 w-36 animate-pulse rounded bg-surface" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-[520px] animate-pulse rounded-lg border border-border bg-surface lg:col-span-7" />
          <div className="h-[420px] animate-pulse rounded-lg border border-border bg-surface lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (loadError || !product) {
    return (
      <div className="mx-auto max-w-lg py-14 text-center">
        <div className="rounded-lg border border-border bg-surface p-8 shadow-sm">
          <ShoppingBag className="mx-auto h-10 w-10 text-ink-secondary" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-extrabold text-ink-primary">
            {t.checkout.notFoundTitle}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">{t.checkout.notFoundBody}</p>
          <Link
            href="/products"
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-md bg-brand-primary px-5 text-xs font-bold text-[#fafafa] hover:bg-brand-secondary"
          >
            {t.checkout.browseMore}
          </Link>
        </div>
      </div>
    );
  }

  if (confirmation) {
    return <CheckoutConfirmationCard confirmation={confirmation} productSlug={product.slug} />;
  }

  const mainImage = product.images?.find((img) => img.isMain) || product.images?.[0];
  const categoryObj = typeof product.categoryId === 'object' ? product.categoryId : null;
  const displayTitle = lang === 'bn' && product.titleBn ? product.titleBn : product.title;
  const displayCategory = categoryObj
    ? lang === 'bn' && categoryObj.nameBn
      ? categoryObj.nameBn
      : categoryObj.name
    : t.card.officialSeller;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: MOTION_EASE }}
      className="space-y-4 pb-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/products/${product.slug}`}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary shadow-sm transition-colors hover:border-brand-primary hover:text-brand-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.checkout.backToProduct}</span>
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="grid items-start gap-6 lg:grid-cols-12">
        {/* Hidden honeypot */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />

        {/* LEFT COLUMN: Buyer Information, Delivery Zone & Payment Method */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-7">
          <section className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-6">
            <h1 className="border-b border-border pb-3 text-sm font-extrabold text-ink-primary sm:pb-3.5 sm:text-base">
              {t.checkout.buyerInfoTitle}
            </h1>

            {submitError && (
              <div className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-4 py-2.5 text-xs font-semibold text-danger">
                {submitError}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.checkout.fullNameLabel}
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t.checkout.fullNamePlaceholder}
                    className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.checkout.phoneLabel}
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={t.checkout.phonePlaceholder}
                    className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="checkout-email"
                  className="mb-1.5 block text-xs font-bold text-ink-primary"
                >
                  {t.checkout.emailLabel}
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  maxLength={160}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder={t.checkout.emailPlaceholder}
                  className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="checkout-division"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.checkout.divisionLabel}
                  </label>
                  <ScrollableSelect
                    id="checkout-division"
                    value={customerDivision}
                    onValueChange={(nextDiv) => {
                      setCustomerDivision(nextDiv);
                      const nextDistricts = BD_DIVISIONS[nextDiv] || [];
                      const nextArea = nextDistricts[0] || '';
                      setCustomerArea(nextArea);
                      setDeliveryZone(
                        nextDiv === 'Dhaka' && nextArea === 'Dhaka' ? 'inside_dhaka' : 'outside_dhaka'
                      );
                    }}
                    options={divisionOptions}
                    buttonClassName="rounded-md bg-input py-2.5 px-3.5 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-area"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.checkout.districtAreaLabel}
                  </label>
                  <ScrollableSelect
                    id="checkout-area"
                    value={customerArea}
                    onValueChange={(nextArea) => {
                      setCustomerArea(nextArea);
                      setDeliveryZone(
                        customerDivision === 'Dhaka' && nextArea === 'Dhaka'
                          ? 'inside_dhaka'
                          : 'outside_dhaka'
                      );
                    }}
                    options={districtOptions}
                    buttonClassName="rounded-md bg-input py-2.5 px-3.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="checkout-address"
                  className="mb-1.5 block text-xs font-bold text-ink-primary"
                >
                  {t.checkout.addressLabel}
                </label>
                <textarea
                  id="checkout-address"
                  required
                  minLength={5}
                  maxLength={400}
                  rows={3}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder={t.checkout.addressPlaceholder}
                  className="w-full rounded-md border border-border bg-input px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>

              {/* Delivery Zone Selection (auto-matched to Division & District) */}
              <div className="pt-1">
                <p className="mb-2 text-xs font-bold text-ink-primary">
                  {t.checkout.deliveryZoneTitle}
                </p>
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

        <CheckoutOrderSummary
          mainImage={mainImage}
          displayTitle={displayTitle}
          displayCategory={displayCategory}
          quantity={quantity}
          setQuantity={setQuantity}
          pricing={pricing}
          submitting={submitting}
        />
      </form>
    </motion.div>
  );
}

export function CheckoutPageClient() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-4">
          <div className="h-9 w-36 animate-pulse rounded bg-surface" />
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="h-[520px] animate-pulse rounded-lg border border-border bg-surface lg:col-span-7" />
            <div className="h-[420px] animate-pulse rounded-lg border border-border bg-surface lg:col-span-5" />
          </div>
        </div>
      }
    >
      <CheckoutPageContent />
    </Suspense>
  );
}
