'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import { formatBdtPrice } from '@/lib/api';
import { useCart } from '@/lib/cartStore';
import { useLanguage } from '@/lib/i18n';
import { trackEvent } from '@/lib/tracker';
import {
  CategoryItem,
  ProductItem,
  PublicStockVariant,
  VendorSummary,
} from '@/types/marketplace';
import { InquiryForm } from '../InquiryForm';
import { ProductDetailVariantPicker } from './ProductDetailVariantPicker';

interface ProductDetailSidebarProps {
  product: ProductItem;
  isOfficialProduct: boolean;
  isFree: boolean;
  hasDiscount: boolean;
  discountLabel: string;
  discountInfo: {
    hasDiscount: boolean;
    finalPrice: number | null;
    originalPrice: number | null;
    badgeLabel: string;
  };
  sellerName: string;
  fullLocationText: string;
  sellerPhone?: string | null;
  sellerEmail?: string | null;
  whatsappHref?: string | null;
  showContact: boolean;
  setShowContact: (v: boolean) => void;
  vendorObj?: VendorSummary | null;
  categoryObj?: CategoryItem | null;
  openChatForProduct: (p: ProductItem) => void;
}

function formatVariantLabel(v: PublicStockVariant): string {
  return v.color ? `${v.label} · ${v.color}` : v.label;
}

export function ProductDetailSidebar({
  product,
  isOfficialProduct,
  isFree,
  hasDiscount,
  discountLabel,
  discountInfo,
  sellerName,
  fullLocationText,
  sellerPhone,
  sellerEmail,
  whatsappHref,
  showContact,
  setShowContact,
  vendorObj,
  categoryObj,
  openChatForProduct,
}: ProductDetailSidebarProps) {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const { addItem, hasItem } = useCart();
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [variantError, setVariantError] = useState<string | null>(null);

  const variants =
    product.stockOptionType &&
    product.stockOptionType !== 'simple' &&
    Array.isArray(product.stockVariants)
      ? product.stockVariants
      : [];
  const hasVariants = variants.length > 0;
  const inStockVariants = variants.filter((v) => v.inStock !== false);

  // Auto-select by default when there is only 1 option (or only 1 in-stock option)
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number | null>(() => {
    if (variants.length === 1 && variants[0].inStock !== false) return 0;
    if (inStockVariants.length === 1) {
      const soleIdx = variants.findIndex((v) => v === inStockVariants[0]);
      return soleIdx >= 0 ? soleIdx : null;
    }
    return null;
  });

  const selectedVariant =
    selectedVariantIdx !== null ? variants[selectedVariantIdx] || null : null;
  const selectedVariantLabel = selectedVariant ? formatVariantLabel(selectedVariant) : undefined;

  const isOutOfStock =
    product.availability === 'out_of_stock' ||
    (hasVariants && inStockVariants.length === 0);

  const canOrderOnline =
    isOfficialProduct &&
    !isOutOfStock &&
    product.priceType !== 'on_request' &&
    product.availability !== 'discontinued' &&
    product.deliveryAvailable !== false;

  const inCart = hasItem(product._id, selectedVariantLabel);

  const ensureVariantSelected = (): boolean => {
    if (!hasVariants) return true;
    if (selectedVariant && selectedVariant.inStock !== false) {
      setVariantError(null);
      return true;
    }
    setVariantError(
      lang === 'bn'
        ? 'অনুগ্রহ করে একটি উপলব্ধ অপশন নির্বাচন করুন।'
        : 'Please select an available option first.'
    );
    return false;
  };

  const buildCartPayload = () => ({
    productId: product._id,
    slug: product.slug,
    title: product.title,
    titleBn: product.titleBn,
    imageUrl: product.images?.[0]?.url,
    price: discountInfo.finalPrice,
    originalPrice: discountInfo.originalPrice,
    hasDiscount,
    priceType: product.priceType || 'fixed',
    listingType: product.listingType || 'sell',
    isOfficial: isOfficialProduct,
    sellerName,
    locationDistrict: product.locationDistrict,
    canOrderOnline,
    variantId: selectedVariant?._id,
    variantLabel: selectedVariantLabel,
    variantColor: selectedVariant
      ? product.stockOptionType === 'color'
        ? selectedVariant.label
        : selectedVariant.color
      : undefined,
  });

  const handleAddToCart = () => {
    if (!ensureVariantSelected()) return;
    addItem(buildCartPayload());
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleOrderNow = () => {
    if (!ensureVariantSelected()) return;
    if (!inCart) {
      addItem(buildCartPayload());
    }
    router.push('/cart');
  };

  return (
    <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
      {/* Card 1: Price, Variant Options, Add to Cart & Order Now */}
      <div className="space-y-4 rounded-lg border border-border bg-surface p-5 shadow-sm">
        <div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <p
              className={`text-lg font-extrabold tabular-nums sm:text-2xl ${
                isOutOfStock ? 'text-rose-700' : isFree ? 'text-[#404245]' : 'text-ink-primary'
              }`}
            >
              {isOutOfStock
                ? lang === 'bn'
                  ? 'স্টক শেষ'
                  : 'Stock Out'
                : isFree
                ? t.card.giveForFree
                : product.priceType === 'on_request'
                ? `${lang === 'bn' ? 'দাম:' : 'Price:'} ${t.card.priceOnRequest}`
                : `${lang === 'bn' ? 'দাম:' : 'Price:'} ${formatBdtPrice(
                    discountInfo.finalPrice,
                    'fixed',
                    lang
                  )}`}
            </p>
            {!isOutOfStock && hasDiscount && discountInfo.originalPrice !== null && (
              <span className="text-sm font-semibold tabular-nums text-ink-secondary/75 line-through">
                {formatBdtPrice(discountInfo.originalPrice, 'fixed', lang)}
              </span>
            )}
            {!isOutOfStock && hasDiscount && (
              <span className="self-center rounded bg-[#19191a] px-2 py-0.5 text-xs font-extrabold text-[#fafafa]">
                {discountLabel}
              </span>
            )}
          </div>

          {!isOutOfStock && isFree && (
            <p className="mt-1 text-xs text-ink-secondary">{t.detail.freeGiveaway}</p>
          )}
        </div>

        {/* Variant Option Selector (circular swatches for colors, pills for sizes/weights/years) */}
        {hasVariants && !isOutOfStock && (
          <ProductDetailVariantPicker
            stockOptionType={product.stockOptionType}
            variants={variants}
            selectedVariantIdx={selectedVariantIdx}
            onSelectVariantIdx={(idx) => {
              setSelectedVariantIdx(idx);
              setVariantError(null);
            }}
            variantError={variantError}
            lang={lang}
          />
        )}

        {/* Primary Purchase CTAs (Official online-orderable items) */}
        {isOfficialProduct && canOrderOnline && (
          <div className="space-y-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={handleAddToCart}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#989a9e] bg-input text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm"
            >
              {justAdded ? (
                <Check className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              ) : (
                <ShoppingCart className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              )}
              {justAdded
                ? lang === 'bn'
                  ? 'কার্টে যোগ হয়েছে'
                  : 'Added to Cart'
                : inCart
                ? lang === 'bn'
                  ? 'কার্টে আরও যোগ করুন'
                  : 'Add Another to Cart'
                : lang === 'bn'
                ? 'কার্টে যোগ করুন'
                : 'Add to Cart'}
            </button>

            <button
              type="button"
              onClick={handleOrderNow}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary text-xs font-bold text-[#fafafa] shadow-sm transition-colors hover:bg-brand-secondary"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {t.detail.orderNow}
            </button>
          </div>
        )}
      </div>

      {/* Card 2: Store Info & Direct Communication (Separated from Purchase Card) */}
      <div className="space-y-3.5 rounded-lg border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-3">
          {isOfficialProduct ? (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface-warm p-1">
              <img src="/images/deyney-icon.png" alt="DeyNey" className="h-8 w-8 object-contain" />
            </span>
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-warm p-1">
              <img
                src="/images/seller-store-default.webp"
                alt={sellerName}
                className="h-8 w-8 object-contain"
              />
            </span>
          )}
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

        <div className="space-y-2.5 border-t border-border pt-3.5">
          {!isOutOfStock && !isOfficialProduct && (sellerPhone || sellerEmail || whatsappHref) && (
            <label className="flex cursor-pointer items-start gap-2 rounded-md border border-[#989a9e]/70 bg-input p-2.5 text-[11px] leading-snug text-ink-secondary">
              <input
                type="checkbox"
                checked={disclaimerAccepted}
                onChange={(e) => setDisclaimerAccepted(e.target.checked)}
                className="mt-0.5 shrink-0 accent-[#19191a]"
              />
              <span>
                {lang === 'bn'
                  ? 'আমি বুঝেছি যে ক্রেতা ও বিক্রেতার মধ্যকার সরাসরি লেনদেনে DeyNey কোনোভাবে জড়িত নয়। বিক্রেতার যোগাযোগের তথ্য দেখা এবং তাঁর সঙ্গে যোগাযোগ করার সিদ্ধান্ত আমি নিজ দায়িত্বে নিচ্ছি।'
                  : 'I understand that DeyNey is not involved in direct transactions between buyers and sellers. I choose to view the seller’s contact information and communicate with them at my own discretion and responsibility.'}
              </span>
            </label>
          )}

          {(sellerPhone || sellerEmail) && (
            <button
              type="button"
              disabled={isOutOfStock || (!isOfficialProduct && !showContact && !disclaimerAccepted)}
              onClick={() => {
                if (isOutOfStock) return;
                const next = !showContact;
                setShowContact(next);
                if (next) {
                  trackEvent({
                    eventType: 'contact_click',
                    productId: product._id,
                    vendorId: vendorObj?._id,
                    metadata: { channel: 'show_contact' },
                  });
                }
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              {showContact && !isOutOfStock ? t.detail.hideContact : t.detail.showContact}
            </button>
          )}

          {!isOutOfStock && showContact && (sellerPhone || sellerEmail) && (
            <div className="space-y-1.5 rounded-md border border-border bg-surface-warm/80 p-3 text-xs">
              {sellerPhone && (
                <a
                  href={`tel:${sellerPhone.replace(/[^+\d]/g, '')}`}
                  className="flex items-center gap-1.5 font-semibold text-brand-primary hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {sellerPhone}
                </a>
              )}
              {sellerEmail && (
                <a
                  href={`mailto:${sellerEmail}`}
                  className="flex items-center gap-1.5 text-ink-secondary hover:text-brand-primary hover:underline"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  {sellerEmail}
                </a>
              )}
            </div>
          )}

          {isOfficialProduct || !whatsappHref ? (
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                if (isOutOfStock) return;
                trackEvent({
                  eventType: 'chat_open',
                  productId: product._id,
                  categoryId: categoryObj?._id,
                });
                openChatForProduct(product);
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-border bg-surface-warm text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-45"
            >
              <MessageSquare className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              {t.detail.chatAdmin}
            </button>
          ) : isOutOfStock || !disclaimerAccepted ? (
            <button
              type="button"
              disabled
              className="flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-md bg-[#19191a] text-xs font-bold text-[#fafafa] opacity-45 shadow-sm"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t.detail.chatSeller}
            </button>
          ) : (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackEvent({
                  eventType: 'contact_click',
                  productId: product._id,
                  categoryId: categoryObj?._id,
                  metadata: { channel: 'whatsapp_chat_seller' },
                });
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#19191a] text-xs font-bold text-[#fafafa] shadow-sm transition-colors hover:bg-[#282829]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t.detail.chatSeller}
            </a>
          )}
        </div>
      </div>

      {/* Card 3: Safety Tips (community sellers) or Direct Inquiry (official products) */}
      {!isOfficialProduct ? (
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
      ) : (
        <div className="rounded-lg border border-border bg-surface p-5 shadow-sm">
          <InquiryForm productId={product._id} productTitle={product.title} />
        </div>
      )}
    </aside>
  );
}
