'use client';

import Link from 'next/link';
import { Suspense, FormEvent, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Truck,
} from 'lucide-react';
import {
  apiFetch,
  BD_DIVISIONS,
  BD_DIVISION_NAMES,
  getDiscountedPrice,
  resolveAssetUrl,
} from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { ProductItem } from '@/types/marketplace';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { MOTION_EASE } from '@/components/MotionPrimitives';

function formatCheckoutMoney(value: number): string {
  const clean = Math.max(0, Number.isFinite(value) ? value : 0);
  return `৳${new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: clean % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(clean)}`;
}

interface OrderConfirmation {
  orderNumber: string;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  deliveryFee: number;
  totalAmount: number;
}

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
  const [sslHint, setSslHint] = useState(false);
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
    const deliveryFee = deliveryRate * quantity;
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
          paymentMethod: 'cod',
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
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-md bg-brand-primary px-5 text-xs font-bold text-[#F8F9FA] hover:bg-brand-secondary"
          >
            {t.checkout.browseMore}
          </Link>
        </div>
      </div>
    );
  }

  if (confirmation) {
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
          <h1 className="mt-4 text-2xl font-extrabold text-ink-primary">
            {t.checkout.successTitle}
          </h1>
          <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-border bg-surface-warm px-4 py-1.5 text-xs font-bold text-ink-primary">
            <span>{t.checkout.successOrderNo}:</span>
            <span className="font-mono text-sm tracking-wider">{confirmation.orderNumber}</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            {t.checkout.successBody}
          </p>

          <div className="mt-6 space-y-2 rounded-md border border-border bg-background p-4 text-left text-xs">
            <div className="flex items-center justify-between">
              <span className="text-ink-secondary">{confirmation.productTitle}</span>
              <span className="font-bold text-ink-primary">&times;{confirmation.quantity}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-secondary">{t.checkout.deliveryChargeLabel}</span>
              <span className="font-semibold text-ink-primary">
                {formatCheckoutMoney(confirmation.deliveryFee)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-extrabold text-ink-primary">
              <span>{t.checkout.totalPayableLabel}</span>
              <span>{formatCheckoutMoney(confirmation.totalAmount)}</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/products/${product.slug}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t.checkout.backToProduct}
            </Link>
            <Link
              href="/products"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-brand-primary px-5 text-xs font-bold text-[#F8F9FA] hover:bg-brand-secondary"
            >
              {t.checkout.browseMore}
            </Link>
          </div>
        </div>
      </motion.div>
    );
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
                    className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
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
                    className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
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
                  className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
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
                    buttonClassName="rounded-md bg-background py-2.5 px-3.5 text-sm"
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
                    buttonClassName="rounded-md bg-background py-2.5 px-3.5 text-sm"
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
                  className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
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
                        : 'border-border bg-background hover:border-[#ADB5BD]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-ink-primary">
                      <Truck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                      {t.checkout.insideDhaka}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums text-ink-primary">
                      ৳60
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={customerDivision === 'Dhaka' && customerArea === 'Dhaka'}
                    onClick={() => setDeliveryZone('outside_dhaka')}
                    className={`flex items-center justify-between rounded-md border px-4 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                      deliveryZone === 'outside_dhaka'
                        ? 'border-brand-primary bg-surface-warm ring-1 ring-brand-primary'
                        : 'border-border bg-background hover:border-[#ADB5BD]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-ink-primary">
                      <Truck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                      {t.checkout.outsideDhaka}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums text-ink-primary">
                      ৳120
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Payment Options Section */}
          <section className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-6">
            <h2 className="border-b border-border pb-3 text-sm font-extrabold text-ink-primary sm:pb-3.5 sm:text-base">
              {t.checkout.paymentTitle}
            </h2>

            <div className="mt-4 space-y-2.5">
              {/* Active COD */}
              <button
                type="button"
                onClick={() => setSslHint(false)}
                className="flex w-full items-start gap-3 rounded-md border border-brand-primary bg-surface-warm p-3.5 text-left ring-1 ring-brand-primary"
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-4 border-brand-primary bg-surface" />
                <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-ink-primary">{t.checkout.codTitle}</p>
                  <p className="mt-0.5 text-[11px] text-ink-secondary">{t.checkout.codSub}</p>
                </div>
              </button>

              {/* Mobile Banking (SSLCommerz later) */}
              <button
                type="button"
                onClick={() => setSslHint(true)}
                className="flex w-full items-center justify-between gap-3 rounded-md border border-border bg-background/70 p-3.5 text-left transition-colors hover:border-[#ADB5BD]"
              >
                <span className="flex items-center gap-3">
                  <span className="h-4 w-4 shrink-0 rounded-full border border-[#ADB5BD] bg-surface" />
                  <Smartphone className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
                  <span className="text-xs font-semibold text-ink-secondary">
                    {t.checkout.mobileBankingTitle}
                  </span>
                </span>
                <span className="shrink-0 rounded bg-surface-warm px-2 py-0.5 text-[10px] font-bold text-ink-secondary">
                  {t.checkout.comingSoonBadge}
                </span>
              </button>

              {/* Card (SSLCommerz later) */}
              <button
                type="button"
                onClick={() => setSslHint(true)}
                className="flex w-full items-center justify-between gap-3 rounded-md border border-border bg-background/70 p-3.5 text-left transition-colors hover:border-[#ADB5BD]"
              >
                <span className="flex items-center gap-3">
                  <span className="h-4 w-4 shrink-0 rounded-full border border-[#ADB5BD] bg-surface" />
                  <CreditCard className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
                  <span className="text-xs font-semibold text-ink-secondary">
                    {t.checkout.cardTitle}
                  </span>
                </span>
                <span className="shrink-0 rounded bg-surface-warm px-2 py-0.5 text-[10px] font-bold text-ink-secondary">
                  {t.checkout.comingSoonBadge}
                </span>
              </button>

              {/* Net Banking (SSLCommerz later) */}
              <button
                type="button"
                onClick={() => setSslHint(true)}
                className="flex w-full items-center justify-between gap-3 rounded-md border border-border bg-background/70 p-3.5 text-left transition-colors hover:border-[#ADB5BD]"
              >
                <span className="flex items-center gap-3">
                  <span className="h-4 w-4 shrink-0 rounded-full border border-[#ADB5BD] bg-surface" />
                  <Building2 className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
                  <span className="text-xs font-semibold text-ink-secondary">
                    {t.checkout.netBankingTitle}
                  </span>
                </span>
                <span className="shrink-0 rounded bg-surface-warm px-2 py-0.5 text-[10px] font-bold text-ink-secondary">
                  {t.checkout.comingSoonBadge}
                </span>
              </button>

              {sslHint && (
                <p className="rounded-md border border-border bg-surface-warm px-3.5 py-2.5 text-xs font-medium text-ink-primary">
                  {t.checkout.sslNotice}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Order Summary */}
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

            {/* Product Item Row */}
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
                  <div className="inline-flex items-center rounded border border-border bg-background">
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
                        {formatCheckoutMoney(pricing.baseUnit)}
                      </span>
                    )}
                    <span className="text-sm font-extrabold tabular-nums text-ink-primary">
                      {formatCheckoutMoney(pricing.finalUnit)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing Breakdown */}
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="font-medium text-ink-secondary">{t.checkout.subtotalLabel}</dt>
                <dd className="font-bold tabular-nums text-ink-primary">
                  {formatCheckoutMoney(pricing.subtotal)}
                </dd>
              </div>

              {pricing.discountTotal > 0 && (
                <div className="flex items-center justify-between">
                  <dt className="font-medium text-ink-secondary">
                    {t.checkout.totalDiscountLabel}
                  </dt>
                  <dd className="font-bold tabular-nums text-[#212529]">
                    -{formatCheckoutMoney(pricing.discountTotal)}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between">
                <dt className="font-medium text-ink-secondary">
                  {t.checkout.deliveryChargeLabel} ({quantity}
                  {lang === 'bn' ? 'টি পণ্য' : ` ${t.checkout.itemUnitLabel}`} &times; ৳
                  {pricing.deliveryRate})
                </dt>
                <dd className="font-bold tabular-nums text-ink-primary">
                  {formatCheckoutMoney(pricing.deliveryFee)}
                </dd>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                <dt className="font-extrabold text-ink-primary">{t.checkout.totalPayableLabel}</dt>
                <dd className="text-lg font-extrabold tabular-nums text-ink-primary">
                  {formatCheckoutMoney(pricing.totalPayable)}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary px-6 text-sm font-bold text-[#F8F9FA] shadow-sm transition-colors hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t.checkout.confirmingBtn : t.checkout.confirmBtn}
            </button>
          </div>
        </aside>
      </form>
    </motion.div>
  );
}

export default function CheckoutPage() {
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
