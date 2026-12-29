'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import { ProductItem } from '@/types/marketplace';
import { formatBdtPrice, getDiscountedPrice, resolveAssetUrl } from '@/lib/api';
import { trackEvent } from '@/lib/tracker';
import { localizeDistrict, useLanguage } from '@/lib/i18n';

interface ProductCardProps {
  product: ProductItem;
  sourceSection?: string;
  isRecommendation?: boolean;
  index?: number;
}

function AdminDnmBadge() {
  return (
    <span
      title="DeyNey Mart Listing"
      className="inline-flex shrink-0 items-center rounded border border-border bg-surface px-1 py-0.5 shadow-sm sm:px-1.5"
    >
      <img
        src="/images/dnm-badge.png"
        alt="DeyNey Mart"
        width={23}
        height={16}
        decoding="async"
        className="h-3.5 w-auto object-contain sm:h-4"
      />
    </span>
  );
}

function CsrDonateBadge() {
  return (
    <span
      title="CSR · Give for Free"
      className="inline-flex shrink-0 items-center rounded border border-border bg-surface px-1 py-0.5 shadow-sm sm:px-1.5"
    >
      <img
        src="/images/csr-badge.webp"
        alt="CSR Give for Free"
        width={27}
        height={16}
        decoding="async"
        className="h-3.5 w-auto object-contain sm:h-4"
      />
    </span>
  );
}

export function ProductCard({
  product,
  sourceSection = 'catalog',
  isRecommendation = false,
  index = 0,
}: ProductCardProps) {
  const { lang, t } = useLanguage();
  const mainImg = product.images?.find((i) => i.isMain) || product.images?.[0];
  const imgSrc = resolveAssetUrl(mainImg?.variants?.medium || mainImg?.url);
  const categoryObj = typeof product.categoryId === 'object' ? product.categoryId : null;

  const handleClick = () => {
    trackEvent({
      eventType: isRecommendation ? 'recommendation_click' : 'product_click',
      productId: product._id,
      categoryId:
        categoryObj?._id || (typeof product.categoryId === 'string' ? product.categoryId : undefined),
      vendorId: product.vendorId?._id,
      sourceSection,
    });
  };

  const isOutOfStock = product.availability === 'out_of_stock';
  const isFree = product.listingType === 'donate' || product.price === 0;
  const discountInfo = !isFree && !isOutOfStock
    ? getDiscountedPrice(
        product.price,
        product.discountType,
        product.discountValue,
        product.discountPercent
      )
    : { hasDiscount: false, finalPrice: 0, originalPrice: null, badgeLabel: '' };
  const hasDiscount = discountInfo.hasDiscount;
  const discountLabel = discountInfo.badgeLabel;
  const priceDisplay = isOutOfStock
    ? lang === 'bn'
      ? 'স্টক শেষ'
      : 'Stock Out'
    : isFree
    ? t.card.giveForFree
    : product.priceType === 'on_request'
    ? t.card.priceOnRequest
    : formatBdtPrice(discountInfo.finalPrice, 'fixed', lang);
  const originalPriceDisplay =
    hasDiscount && discountInfo.originalPrice !== null
      ? formatBdtPrice(discountInfo.originalPrice, 'fixed', lang)
      : null;
  const displayTitle = lang === 'bn' && product.titleBn ? product.titleBn : product.title;

  const sellerDisplayName =
    product.ownershipType === 'admin'
      ? t.card.officialSeller
      : product.sellerInfo?.name || product.vendorId?.businessName || t.card.communitySeller;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.38, delay: Math.min((index % 8) * 0.04, 0.28), ease: MOTION_EASE }}
      whileHover={{ y: -4 }}
      className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-sm transition-shadow hover:border-brand-secondary/70 hover:shadow-md"
    >
      <Link
        href={`/products/${product.slug}`}
        onClick={handleClick}
        className="relative block aspect-[4/3] overflow-hidden bg-surface-warm"
      >
        <img
          src={imgSrc}
          alt={mainImg?.alt || product.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = '/images/product-placeholder.svg';
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {hasDiscount && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center rounded bg-[#19191a] px-2 py-0.5 text-[11px] font-extrabold tracking-tight text-[#fafafa] shadow-sm">
            {discountLabel}
          </span>
        )}

        <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex translate-y-2 items-center gap-1 rounded bg-surface px-2.5 py-1 text-[11px] font-semibold text-brand-primary opacity-0 shadow-md transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          {t.card.viewDetails}
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </span>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4">
        <div>
          {categoryObj && (
            <p className="mb-0.5 truncate text-[8.5px] font-medium uppercase tracking-wide text-ink-secondary sm:mb-1 sm:text-[10px] sm:tracking-wider sm:text-brand-secondary">
              {lang === 'bn' && categoryObj.nameBn ? categoryObj.nameBn : categoryObj.name}
            </p>
          )}
          <h3 className="truncate text-[13px] font-bold leading-snug text-ink-primary transition-colors group-hover:text-brand-primary sm:text-[15px] sm:font-semibold">
            <Link href={`/products/${product.slug}`} onClick={handleClick} title={displayTitle}>
              {displayTitle}
            </Link>
          </h3>
        </div>

        <div className="mt-2.5 space-y-2 sm:mt-3.5 sm:space-y-2.5">
          <div className="flex items-center justify-between gap-1 sm:gap-2">
            <div className="flex min-w-0 flex-wrap items-baseline gap-1 sm:gap-1.5">
              <span
                className={`whitespace-nowrap font-extrabold tabular-nums ${
                  isOutOfStock || isFree || product.priceType === 'on_request'
                    ? 'text-[11px] sm:text-sm'
                    : 'text-xs sm:text-base'
                } ${isOutOfStock ? 'text-rose-700' : isFree ? 'text-[#404245]' : 'text-ink-primary'}`}
              >
                {priceDisplay}
              </span>
              {originalPriceDisplay && (
                <span className="text-[10px] font-medium tabular-nums text-ink-secondary/75 line-through sm:text-xs">
                  {originalPriceDisplay}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {product.listingType === 'donate' && <CsrDonateBadge />}
              {product.ownershipType === 'admin' && <AdminDnmBadge />}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1 border-t border-border pt-2 text-[10px] text-ink-secondary sm:gap-2 sm:pt-2.5 sm:text-xs">
            <span className="flex min-w-0 items-center gap-1.5">
              <img
                src="/images/seller-store-default.webp"
                alt=""
                aria-hidden="true"
                width={20}
                height={19}
                loading="lazy"
                decoding="async"
                className="block h-4 w-4 shrink-0 rounded object-contain sm:h-5 sm:w-5"
              />
              <span
                className={`truncate leading-none pt-[1px] ${
                  product.ownershipType === 'admin'
                    ? 'text-[11px] font-bold text-ink-primary sm:text-[13px]'
                    : 'font-medium'
                }`}
              >
                {sellerDisplayName}
              </span>
            </span>
            {product.locationDistrict && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-surface-warm px-1.5 py-0.5 text-[11px] font-medium">
                <MapPin className="h-3 w-3 text-accent" aria-hidden="true" />
                {localizeDistrict(product.locationDistrict, lang)}
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded border border-border bg-surface">
      <div className="aspect-[4/3] animate-pulse bg-surface-warm" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-1/3 animate-pulse rounded bg-surface-warm" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-surface-warm" />
        <div className="h-5 w-2/5 animate-pulse rounded bg-surface-warm" />
        <div className="h-3 w-full animate-pulse rounded bg-surface-warm" />
      </div>
    </div>
  );
}
