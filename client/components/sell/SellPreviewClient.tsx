'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Calendar,
  Eye,
  MapPin,
  MessageCircle,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { formatBdtPrice, getDiscountedPrice } from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { prepareRichHtmlForDisplay } from '@/lib/sanitizeHtml';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import { ProductDetailGallery } from '@/components/product/ProductDetailGallery';
import { ConditionIcon } from '@/components/product/ConditionIcon';
import { ProductItem } from '@/types/marketplace';

export const SELL_PREVIEW_PREFIX = 'dn_sell_preview_';

function SellPreviewContent() {
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();
  const key = searchParams.get('key') || '';
  const [product, setProduct] = useState<ProductItem | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const storageKey = key.startsWith(SELL_PREVIEW_PREFIX) ? key : `${SELL_PREVIEW_PREFIX}${key}`;
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        setProduct(JSON.parse(raw) as ProductItem);
      }
    } catch {
      setProduct(null);
    } finally {
      setLoaded(true);
    }
  }, [key]);

  if (!loaded) {
    return (
      <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-border bg-surface p-10 shadow-sm">
        <LoadingSpinner size="lg" label={lang === 'bn' ? 'প্রিভিউ লোড হচ্ছে...' : 'Loading preview...'} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-border bg-surface p-8 text-center shadow-sm">
        <Eye className="mx-auto h-10 w-10 text-ink-secondary" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-bold text-ink-primary">
          {lang === 'bn' ? 'কোনো প্রিভিউ তথ্য পাওয়া যায়নি' : 'Preview data not found'}
        </h1>
        <p className="mt-1 text-xs text-ink-secondary">
          {lang === 'bn'
            ? 'অনুগ্রহ করে বিক্রি পৃষ্ঠা থেকে আবার "লাইভ প্রিভিউ" বাটনে ক্লিক করুন।'
            : 'Please return to the sell page and click "Live Preview" again.'}
        </p>
        <Link
          href="/sell"
          className="mt-5 inline-flex min-h-[40px] items-center rounded bg-brand-primary px-5 text-xs font-bold text-white hover:bg-brand-secondary"
        >
          {lang === 'bn' ? 'বিক্রি পৃষ্ঠায় ফিরে যান' : 'Back to Sell Page'}
        </Link>
      </div>
    );
  }

  const isFree =
    product.listingType === 'donate' || (product.priceType !== 'on_request' && product.price === 0);
  const discountInfo = getDiscountedPrice(
    isFree ? 0 : product.price,
    product.discountType,
    product.discountValue,
    product.discountPercent,
    lang
  );
  const hasDiscount = !isFree && product.priceType !== 'on_request' && discountInfo.hasDiscount;
  const discountLabel = hasDiscount ? discountInfo.badgeLabel : '';

  const categoryObj = typeof product.categoryId === 'object' ? product.categoryId : null;
  const subcategoryObj = typeof product.subcategoryId === 'object' ? product.subcategoryId : null;
  const images =
    product.images && product.images.length > 0
      ? product.images
      : [{ url: '/images/product-placeholder.svg', alt: product.title, isMain: true }];
  const specs = product.specifications ? Object.entries(product.specifications) : [];

  const sellerName =
    product.sellerInfo?.name || (lang === 'bn' ? 'বিক্রেতা' : 'Seller');
  const fullLocationText = Array.from(
    new Set(
      [
        product.streetAddress?.trim(),
        product.locationDistrict ? localizeDistrict(product.locationDistrict, lang) : '',
        product.locationDivision ? localizeDivision(product.locationDivision, lang) : '',
      ].filter(Boolean)
    )
  ).join(', ');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: MOTION_EASE }}
      className="space-y-5"
    >
      {/* Top Preview Mode Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-sm">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="font-semibold">
            {lang === 'bn'
              ? 'লাইভ প্রিভিউ মোড — অ্যাডমিন অনুমোদনের পর আপনার পণ্যটি ঠিক এভাবে দেখাবে।'
              : 'Live Preview Mode — This is a demo view showing how your listing will look once published.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.close()}
          className="inline-flex min-h-[32px] items-center gap-1 rounded border border-amber-300 bg-white px-3 text-xs font-bold text-amber-950 hover:bg-amber-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          {lang === 'bn' ? 'প্রিভিউ বন্ধ করুন' : 'Close Preview'}
        </button>
      </div>

      {/* Authentic 2-Column Product Showcase */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <ProductDetailGallery
            images={images}
            title={lang === 'bn' && product.titleBn ? product.titleBn : product.title}
          />

          <div className="space-y-4 rounded-lg border border-border bg-surface p-4 shadow-sm sm:space-y-5 sm:p-6">
            <div>
              {product.listingType === 'donate' && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm">
                    <img
                      src="/images/csr-badge.webp"
                      alt="CSR Give for Free"
                      className="h-5 w-auto object-contain"
                    />
                  </span>
                </div>
              )}

              {(categoryObj || subcategoryObj) && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-brand-primary">
                  {categoryObj && (
                    <span>
                      {lang === 'bn' && categoryObj.nameBn ? categoryObj.nameBn : categoryObj.name}
                    </span>
                  )}
                  {subcategoryObj && (
                    <>
                      <span className="text-ink-secondary">/</span>
                      <span>
                        {lang === 'bn' && subcategoryObj.nameBn
                          ? subcategoryObj.nameBn
                          : subcategoryObj.name}
                      </span>
                    </>
                  )}
                </div>
              )}

              <h1 className="mt-1 text-lg font-extrabold tracking-tight text-ink-primary sm:text-2xl">
                {lang === 'bn' && product.titleBn ? product.titleBn : product.title}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                  {t.detail.listedOn}:{' '}
                  {new Date().toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-BD', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <span className="hidden h-3.5 w-px bg-border sm:inline-block" aria-hidden="true" />
                <span className="inline-flex items-center gap-1.5">
                  <ConditionIcon
                    condition={product.condition || 'good'}
                    className="h-4 w-4 text-brand-primary"
                  />
                  <span>
                    {t.catalog.condition}:{' '}
                    <strong className="font-semibold text-ink-primary">
                      {(
                        {
                          new: t.catalog.condNew,
                          like_new: t.catalog.condLikeNew,
                          good: t.catalog.condGood,
                          fair: t.catalog.condFair,
                          used: t.catalog.condUsed,
                        } as Record<string, string>
                      )[product.condition || 'good'] ||
                        product.condition ||
                        t.catalog.condGood}
                    </strong>
                  </span>
                </span>
              </div>

              {product.shortDescription && (
                <p className="mt-3 rounded-md border border-border bg-input px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                  {product.shortDescription}
                </p>
              )}
            </div>

            {specs.length > 0 && (
              <div className="border-t border-border pt-5">
                <h2 className="text-sm font-bold text-ink-primary">{t.detail.specifications}</h2>
                <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {specs.map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-md border border-border/80 bg-input/90 px-3.5 py-2.5"
                    >
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                        {k}
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink-primary">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="space-y-4 border-t border-border pt-5">
              <div>
                <h2 className="text-sm font-bold text-ink-primary sm:text-base">
                  {t.detail.description}
                </h2>
                <div
                  className="rich-content mt-2 text-sm leading-relaxed text-ink-secondary sm:text-[15.5px]"
                  dangerouslySetInnerHTML={{
                    __html: prepareRichHtmlForDisplay(
                      product.description ||
                        (lang === 'bn'
                          ? 'এখানে আপনার পণ্যের বিস্তারিত বিবরণ দেখানো হবে।'
                          : 'Your detailed product description will appear here.')
                    ),
                  }}
                />
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 rounded-md border border-border bg-surface-warm/60 px-3.5 py-2.5">
                  <Truck className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                      {lang === 'bn' ? 'ডেলিভারি' : 'Delivery'}
                    </p>
                    <p className="text-xs font-semibold text-ink-primary">
                      {product.deliveryAvailable !== false
                        ? lang === 'bn'
                          ? 'সারা বাংলাদেশে কুরিয়ার / ডেলিভারি সুবিধা আছে'
                          : 'Courier / Delivery Available Across Bangladesh'
                        : lang === 'bn'
                        ? 'কুরিয়ার সুবিধা নেই'
                        : 'Local Pickup Only'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-md border border-border bg-surface-warm/60 px-3.5 py-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                      {lang === 'bn' ? 'ওয়ারেন্টি' : 'Warranty'}
                    </p>
                    <p className="text-xs font-semibold text-ink-primary">
                      {product.hasWarranty && product.warrantyDays
                        ? lang === 'bn'
                          ? `${new Intl.NumberFormat('bn-BD').format(product.warrantyDays)} দিনের ওয়ারেন্টি`
                          : `${product.warrantyDays} Days Warranty`
                        : lang === 'bn'
                        ? 'ওয়ারেন্টি নেই'
                        : 'No Warranty'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR PREVIEW (4 cols) */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
          <div className="space-y-4 rounded-lg border border-border bg-surface p-5 shadow-sm">
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <p className="text-lg font-extrabold tabular-nums text-ink-primary sm:text-2xl">
                  {isFree
                    ? t.card.giveForFree
                    : product.priceType === 'on_request'
                    ? `${lang === 'bn' ? 'দাম:' : 'Price:'} ${t.card.priceOnRequest}`
                    : `${lang === 'bn' ? 'দাম:' : 'Price:'} ${formatBdtPrice(
                        discountInfo.finalPrice,
                        'fixed',
                        lang
                      )}`}
                </p>
                {hasDiscount && discountInfo.originalPrice !== null && (
                  <span className="text-sm font-semibold tabular-nums text-ink-secondary/75 line-through">
                    {formatBdtPrice(discountInfo.originalPrice, 'fixed', lang)}
                  </span>
                )}
                {hasDiscount && (
                  <span className="self-center rounded bg-[#19191a] px-2 py-0.5 text-xs font-extrabold text-[#fafafa]">
                    {discountLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-warm p-1">
                  <img
                    src="/images/seller-store-default.webp"
                    alt={sellerName}
                    className="h-8 w-8 object-contain"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink-primary">{sellerName}</p>
                  {fullLocationText && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-secondary">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-primary" aria-hidden="true" />
                      <span className="truncate">{fullLocationText}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="rounded-md border border-[#989a9e]/70 bg-input p-2.5 text-[11px] leading-snug text-ink-secondary">
                {lang === 'bn'
                  ? 'আমি বুঝেছি যে ক্রেতা ও বিক্রেতার মধ্যকার সরাসরি লেনদেনে DeyNey কোনোভাবে জড়িত নয়। বিক্রেতার যোগাযোগের তথ্য দেখা এবং তাঁর সঙ্গে যোগাযোগ করার সিদ্ধান্ত আমি নিজ দায়িত্বে নিচ্ছি।'
                  : 'I understand that DeyNey is not involved in direct transactions between buyers and sellers. I choose to view the seller’s contact information and communicate with them at my own discretion and responsibility.'}
              </div>
              <button
                type="button"
                disabled
                className="flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-md bg-brand-primary text-xs font-bold text-white opacity-60"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                {t.detail.showContact}
              </button>
              <button
                type="button"
                disabled
                className="flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-md bg-[#19191a] text-xs font-bold text-[#fafafa] opacity-60"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                {t.detail.chatSeller}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-5 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink-primary">
              <ShieldAlert className="h-4 w-4 text-accent" aria-hidden="true" />
              {t.detail.safetyTips}
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-ink-secondary">
              <li>{t.detail.tip1}</li>
              <li>{t.detail.tip2}</li>
              <li>{t.detail.tip3}</li>
              <li>{t.detail.tip4}</li>
              <li>{t.detail.tip5}</li>
            </ul>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}

export function SellPreviewClient() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
          Loading preview...
        </div>
      }
    >
      <SellPreviewContent />
    </Suspense>
  );
}
