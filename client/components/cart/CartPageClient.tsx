'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { formatBdtPrice, resolveAssetUrl } from '@/lib/api';
import { useCart } from '@/lib/cartStore';
import { localizeDistrict, useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';

export function CartPageClient() {
  const { items, totalCount, hydrated, removeItem, updateQuantity, clearCart } = useCart();
  const { lang } = useLanguage();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: MOTION_EASE }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-ink-primary sm:text-2xl">
            <ShoppingCart className="h-5 w-5 text-brand-primary sm:h-6 sm:w-6" aria-hidden="true" />
            {lang === 'bn' ? 'আপনার কার্ট' : 'Your Cart'}
            {hydrated && totalCount > 0 && (
              <span className="rounded bg-surface-warm px-2 py-0.5 text-xs font-extrabold tabular-nums text-ink-primary">
                {lang === 'bn' ? new Intl.NumberFormat('bn-BD').format(totalCount) : totalCount}
              </span>
            )}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
            {lang === 'bn'
              ? 'অ্যাকাউন্ট ছাড়াই আপনার পছন্দের পণ্যগুলো এখানে সংরক্ষিত থাকে। প্রতিটি পণ্য আলাদাভাবে অর্ডার করতে পারবেন।'
              : 'Saved automatically without an account. Order each item individually whenever you are ready.'}
          </p>
        </div>

        {hydrated && items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-rose-300 bg-rose-50 px-3.5 text-xs font-bold text-rose-800 transition-colors hover:bg-rose-600 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'bn' ? 'কার্ট খালি করুন' : 'Clear Cart'}
          </button>
        )}
      </div>

      {/* Body */}
      {!hydrated ? (
        <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
          {lang === 'bn' ? 'কার্ট লোড হচ্ছে...' : 'Loading cart...'}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded border border-border bg-surface px-4 py-14 text-center shadow-sm">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface-warm text-brand-primary">
            <ShoppingCart className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-bold text-ink-primary sm:text-lg">
            {lang === 'bn' ? 'আপনার কার্টটি খালি' : 'Your cart is empty'}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-ink-secondary sm:text-sm">
            {lang === 'bn'
              ? 'পণ্য ঘুরে দেখুন এবং পরে দেখার বা অর্ডার করার জন্য কার্টে যোগ করুন।'
              : 'Browse products and add items to your cart to save or order them individually.'}
          </p>
          <Link
            href="/products"
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded bg-brand-primary px-6 text-xs font-bold text-white hover:bg-brand-secondary"
          >
            {lang === 'bn' ? 'সকল পণ্য দেখুন' : 'Browse Products'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const displayTitle = lang === 'bn' && item.titleBn ? item.titleBn : item.title;
            const isFree = item.listingType === 'donate' || (item.priceType !== 'on_request' && item.price === 0);
            return (
              <article
                key={item.productId}
                className="flex flex-col gap-4 rounded border border-border bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                  <Link
                    href={`/products/${encodeURIComponent(item.slug)}`}
                    className="h-20 w-24 shrink-0 overflow-hidden rounded border border-border bg-input sm:h-24 sm:w-28"
                  >
                    <img
                      src={resolveAssetUrl(item.imageUrl)}
                      alt={displayTitle}
                      className="h-full w-full object-cover transition-transform hover:scale-105"
                    />
                  </Link>

                  <div className="min-w-0 space-y-1">
                    <Link
                      href={`/products/${encodeURIComponent(item.slug)}`}
                      className="line-clamp-2 text-sm font-bold text-ink-primary hover:underline sm:text-base"
                    >
                      {displayTitle}
                    </Link>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                      <span className="flex items-center gap-1.5">
                        <img
                          src={item.isOfficial ? '/images/deyney-icon.png' : '/images/seller-store-default.webp'}
                          alt=""
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 rounded object-contain"
                        />
                        <span className={item.isOfficial ? 'font-bold text-ink-primary' : 'font-medium'}>
                          {item.sellerName}
                        </span>
                      </span>
                      {item.locationDistrict && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-surface-warm px-1.5 py-0.5 text-[11px] font-medium">
                          <MapPin className="h-3 w-3 text-accent" aria-hidden="true" />
                          {localizeDistrict(item.locationDistrict, lang)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                      <span className="text-sm font-extrabold tabular-nums text-ink-primary sm:text-base">
                        {isFree
                          ? lang === 'bn'
                            ? 'বিনামূল্যে দিন'
                            : 'Give for Free'
                          : item.priceType === 'on_request'
                          ? lang === 'bn'
                            ? 'আলোচনা সাপেক্ষে'
                            : 'Price on Request'
                          : formatBdtPrice(item.price, 'fixed', lang)}
                      </span>
                      {item.hasDiscount && item.originalPrice != null && (
                        <span className="text-xs tabular-nums text-ink-secondary/75 line-through">
                          {formatBdtPrice(item.originalPrice, 'fixed', lang)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Controls: Quantity + Individual Order Now + Remove */}
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 sm:shrink-0 sm:border-t-0 sm:pt-0">
                  <div className="inline-flex items-center rounded border border-border bg-input">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="flex h-9 w-8 items-center justify-center text-ink-primary hover:bg-surface-warm"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-[2rem] text-center text-xs font-bold tabular-nums text-ink-primary">
                      {lang === 'bn'
                        ? new Intl.NumberFormat('bn-BD').format(item.quantity)
                        : item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      className="flex h-9 w-8 items-center justify-center text-ink-primary hover:bg-surface-warm"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {item.canOrderOnline ? (
                    <Link
                      href={`/checkout?product=${encodeURIComponent(item.slug)}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-bold text-[#fafafa] transition-colors hover:bg-brand-secondary"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      {lang === 'bn' ? 'এখনই অর্ডার করুন' : 'Order Now'}
                    </Link>
                  ) : (
                    <Link
                      href={`/products/${encodeURIComponent(item.slug)}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-border bg-surface-warm px-3.5 text-xs font-bold text-ink-primary hover:border-brand-primary"
                    >
                      {lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Details'}
                    </Link>
                  )}

                  <button
                    type="button"
                    aria-label="Remove item from cart"
                    onClick={() => removeItem(item.productId)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 transition-colors hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
