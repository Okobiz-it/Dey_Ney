'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import { apiFetch, formatBdtPrice, getDiscountedPrice, resolveAssetUrl } from '@/lib/api';
import { ProductItem } from '@/types/marketplace';
import { trackEvent, flushBehaviorEvents } from '@/lib/tracker';
import { useMarketplaceUi } from './Providers';
import { InquiryForm } from './InquiryForm';
import { ReportSellerCard } from './ReportSellerForm';
import { ProductCard } from './ProductCard';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from './MotionPrimitives';

export function ProductDetailClient({
  product,
}: {
  product: ProductItem;
  relatedCategoryProducts?: ProductItem[];
}) {
  const router = useRouter();
  const { openChatForProduct } = useMarketplaceUi();
  const { lang, t } = useLanguage();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showContact, setShowContact] = useState(false);
  const [showAddress, setShowAddress] = useState(false);
  const visibleStartRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);

  const categoryObj = typeof product.categoryId === 'object' ? product.categoryId : null;
  const subcategoryObj = typeof product.subcategoryId === 'object' ? product.subcategoryId : null;
  const vendorObj = product.vendorId;
  const sellerInfo = product.sellerInfo;
  const isOfficialProduct = product.ownershipType === 'admin';
  const sellerName = isOfficialProduct
    ? t.card.officialSeller
    : sellerInfo?.name || vendorObj?.businessName || t.card.communitySeller;
  const sellerPhone = sellerInfo?.mobile || vendorObj?.publicContactPhone;
  const sellerWhatsapp = sellerInfo?.whatsapp || vendorObj?.whatsapp || sellerPhone;
  const sellerEmail = sellerInfo?.email || vendorObj?.publicContactEmail;

  const waDigits = sellerWhatsapp ? sellerWhatsapp.replace(/[^0-9]/g, '') : '';
  const normalizedWaDigits = waDigits.startsWith('0') ? `88${waDigits}` : waDigits;
  const whatsappDefaultMessage =
    lang === 'bn'
      ? `আসসালামু আলাইকুম! আমি দেইনেই মার্কেটপ্লেসে "${product.title}" পণ্যটি সম্পর্কে জানতে চাচ্ছি। এটি কি এখনো পাওয়া যাবে?`
      : `Hello! I am interested in "${product.title}" listed on DeyNey Marketplace. Is it still available?`;
  const whatsappHref = normalizedWaDigits
    ? `https://wa.me/${normalizedWaDigits}?text=${encodeURIComponent(whatsappDefaultMessage)}`
    : undefined;

  const isFree = product.listingType === 'donate' || product.price === 0;
  const discountInfo = !isFree
    ? getDiscountedPrice(
      product.price,
      product.discountType,
      product.discountValue,
      product.discountPercent
    )
    : { hasDiscount: false, finalPrice: 0, originalPrice: null, badgeLabel: '' };
  const hasDiscount = discountInfo.hasDiscount;
  const discountLabel = discountInfo.badgeLabel;

  useEffect(() => {
    trackEvent(
      {
        eventType: 'product_view',
        productId: product._id,
        categoryId: categoryObj?._id,
        vendorId: vendorObj?._id,
        sourceSection: 'product_detail',
      },
      `view-${product._id}`
    );
    void flushBehaviorEvents(false);

    if (document.visibilityState === 'visible') {
      visibleStartRef.current = Date.now();
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && visibleStartRef.current !== null) {
        accumulatedMsRef.current += Date.now() - visibleStartRef.current;
        visibleStartRef.current = null;
      } else if (document.visibilityState === 'visible') {
        visibleStartRef.current = Date.now();
      }
    };

    const sendDwell = () => {
      let total = accumulatedMsRef.current;
      if (visibleStartRef.current !== null) {
        total += Date.now() - visibleStartRef.current;
      }
      if (total > 0) {
        trackEvent({
          eventType: 'product_dwell',
          productId: product._id,
          categoryId: categoryObj?._id,
          vendorId: vendorObj?._id,
          dwellMs: total,
          isBounce: total < 2000,
        });
        void flushBehaviorEvents(true);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', sendDwell);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', sendDwell);
      sendDwell();
    };
  }, [product._id, categoryObj?._id, vendorObj?._id]);

  const similarQuery = useQuery({
    queryKey: ['recommendations', 'similar', product._id],
    queryFn: () =>
      apiFetch<ProductItem[]>(`/recommendations/similar/${product._id}?limit=4`).then((r) => r.data),
  });

  const images =
    product.images && product.images.length > 0
      ? product.images
      : [{ url: '/images/product-placeholder.svg', alt: product.title }];
  const activeImg = images[selectedIdx] || images[0];
  const specs = product.specifications ? Object.entries(product.specifications) : [];

  const locationParts = Array.from(
    new Set(
      [
        product.streetAddress,
        vendorObj?.area,
        localizeDistrict(vendorObj?.district || product.locationDistrict || 'Dhaka', lang),
        product.locationDivision ? localizeDivision(product.locationDivision, lang) : '',
      ].filter(Boolean)
    )
  );
  const fullLocationText = locationParts.join(', ');
  const hasDistinctStoreAddress =
    Boolean(vendorObj?.address) &&
    vendorObj!.address!.trim().toLowerCase() !== (product.streetAddress || '').trim().toLowerCase();

  const formattedPublishedDate = product.publishedAt
    ? new Date(product.publishedAt).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: MOTION_EASE }}
      className="space-y-4"
    >
      {/* Back navigation */}
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined' && window.history.length > 1) {
              router.back();
            } else {
              router.push('/products');
            }
          }}
          aria-label="Go back"
          className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary shadow-sm transition-colors hover:border-brand-primary hover:text-brand-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.detail.back}</span>
        </button>
      </div>

      {/* Main 2-Column Product Showcase (Left: Media + Details, Right: Sticky Price/Seller/Actions) */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Gallery Card */}
          <div className="rounded-lg border border-border bg-surface p-3 shadow-sm">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-surface-warm">
              <img
                src={resolveAssetUrl(activeImg.url)}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
              />
              <AnimatePresence mode="wait">
                <motion.img
                  key={activeImg.url}
                  src={resolveAssetUrl(activeImg.url)}
                  alt={activeImg.alt || product.title}
                  initial={{ opacity: 0, scale: 0.99 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: MOTION_EASE }}
                  className="relative z-10 h-full w-full object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/images/product-placeholder.svg';
                  }}
                />
              </AnimatePresence>

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => setSelectedIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setSelectedIdx((i) => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              <span className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                {selectedIdx + 1}/{images.length}
              </span>
            </div>

            {images.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={`${img.url}-${i}`}
                    type="button"
                    onClick={() => setSelectedIdx(i)}
                    className={`h-16 w-20 shrink-0 overflow-hidden rounded border-2 transition-opacity ${
                      i === selectedIdx
                        ? 'border-brand-primary opacity-100'
                        : 'border-border opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={resolveAssetUrl(img.variants?.thumb || img.url)}
                      alt={`${product.title} preview ${i + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details, Specs & Description Card */}
          <div className="space-y-4 rounded-lg border border-border bg-surface p-4 shadow-sm sm:space-y-5 sm:p-6">
            {/* Top Badges (DNM & CSR Icons only) + Breadcrumb + Title + Metadata */}
            <div>
              {(product.listingType === 'donate' || isOfficialProduct) && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {product.listingType === 'donate' && (
                    <span
                      title="CSR · Give for Free"
                      className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm"
                    >
                      <img
                        src="/images/csr-badge.webp"
                        alt="CSR Give for Free"
                        className="h-5 w-auto object-contain"
                      />
                    </span>
                  )}
                  {isOfficialProduct && product.priceType !== 'on_request' && (
                    <span
                      title="DeyNey Official Product"
                      className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm"
                    >
                      <img
                        src="/images/dnm-badge.png"
                        alt="DeyNey Official"
                        className="h-5 w-auto object-contain"
                      />
                    </span>
                  )}
                </div>
              )}

              {(categoryObj || subcategoryObj) && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-brand-primary">
                  {categoryObj && (
                    <Link
                      href={`/products?category=${encodeURIComponent(categoryObj.slug)}`}
                      className="hover:underline"
                    >
                      {lang === 'bn' && categoryObj.nameBn ? categoryObj.nameBn : categoryObj.name}
                    </Link>
                  )}
                  {subcategoryObj && (
                    <>
                      <span className="text-ink-secondary">/</span>
                      <Link
                        href={`/products?category=${encodeURIComponent(subcategoryObj.slug)}`}
                        className="hover:underline"
                      >
                        {lang === 'bn' && subcategoryObj.nameBn
                          ? subcategoryObj.nameBn
                          : subcategoryObj.name}
                      </Link>
                    </>
                  )}
                </div>
              )}

              <h1 className="mt-1.5 text-lg font-extrabold tracking-tight text-ink-primary sm:text-2xl">
                {lang === 'bn' && product.titleBn ? product.titleBn : product.title}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                {formattedPublishedDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                    {t.detail.listedOn}: {formattedPublishedDate}
                  </span>
                )}
              </div>
            </div>

            {product.shortDescription &&
              product.shortDescription.trim() !== product.description.trim() && (
                <p className="rounded-md border border-border bg-surface-warm/60 px-4 py-3 text-sm font-medium text-ink-primary">
                  {product.shortDescription}
                </p>
              )}

            {/* Specifications Grid */}
            {specs.length > 0 && (
              <div className="border-t border-border pt-5">
                <h2 className="mb-3 text-sm font-bold text-ink-primary">
                  {t.detail.specifications}
                </h2>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {specs.map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-md border border-border/80 bg-background/70 px-3.5 py-2.5"
                    >
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                        {k}
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink-primary">
                        {String(v)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Full Description + Delivery & Warranty Info */}
            <div className="border-t border-border pt-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">{t.detail.description}</h2>
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-secondary sm:text-sm">
                  {product.description}
                </p>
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
                        ? 'সরাসরি দেখা করে সংগ্রহযোগ্য'
                        : 'Direct Pickup Only'}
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
                          ? `${product.warrantyDays} দিনের ওয়ারেন্টি`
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

        {/* RIGHT SIDEBAR (4 cols, sticky) */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
          {/* Unified Price, Seller & Contact Card (Every action appears ONCE) */}
          <div className="space-y-4 rounded-lg border border-border bg-surface p-5 shadow-sm">
            {/* Price */}
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <p
                  className={`text-lg font-extrabold tabular-nums sm:text-2xl ${
                    isFree ? 'text-[#343A40]' : 'text-ink-primary'
                  }`}
                >
                  {isFree
                    ? t.card.giveForFree
                    : product.priceType === 'on_request'
                    ? `${lang === 'bn' ? 'দাম:' : 'Price:'} ${t.card.priceOnRequest}`
                    : `${lang === 'bn' ? 'দাম:' : 'Price:'} ${formatBdtPrice(discountInfo.finalPrice, 'fixed', lang)}`}
                </p>
                {hasDiscount && discountInfo.originalPrice !== null && (
                  <span className="text-sm font-semibold tabular-nums text-ink-secondary/75 line-through">
                    {formatBdtPrice(discountInfo.originalPrice, 'fixed', lang)}
                  </span>
                )}
                {hasDiscount && (
                  <span className="self-center rounded bg-[#212529] px-2 py-0.5 text-xs font-extrabold text-[#F8F9FA]">
                    {discountLabel}
                  </span>
                )}
              </div>

              {isFree && (
                <p className="mt-1 text-xs text-ink-secondary">{t.detail.freeGiveaway}</p>
              )}
            </div>

            {/* Seller Info */}
            <div className="border-t border-border pt-4">
              <div className="flex items-center gap-3">
                {isOfficialProduct ? (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface-warm p-1">
                    <img
                      src="/images/deyney-icon.png"
                      alt="DeyNey"
                      className="h-8 w-8 object-contain"
                    />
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
            </div>

            {/* Primary Contact Actions (Single instance each) */}
            <div className="space-y-2.5 border-t border-border pt-4">
              {sellerPhone && (
                <button
                  type="button"
                  onClick={() => {
                    setShowContact(true);
                    trackEvent({
                      eventType: 'contact_click',
                      productId: product._id,
                      vendorId: vendorObj?._id,
                      metadata: { channel: 'show_contact' },
                    });
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {showContact ? sellerPhone : t.detail.showContact}
                </button>
              )}

              {showContact && (sellerPhone || sellerEmail) && (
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
                  onClick={() => {
                    trackEvent({
                      eventType: 'chat_open',
                      productId: product._id,
                      categoryId: categoryObj?._id,
                    });
                    openChatForProduct(product);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-border bg-surface-warm text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary"
                >
                  <MessageSquare className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  {t.detail.chatAdmin}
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
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#ADB5BD] bg-surface-warm text-xs font-bold text-ink-primary transition-colors hover:border-[#212529] hover:bg-[#212529] hover:text-[#F8F9FA]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  {t.detail.chatSeller}
                </a>
              )}

              {isOfficialProduct &&
                product.priceType !== 'on_request' &&
                product.availability !== 'out_of_stock' &&
                product.availability !== 'discontinued' &&
                product.deliveryAvailable !== false && (
                  <Link
                    href={`/checkout?product=${encodeURIComponent(product.slug)}`}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary text-xs font-bold text-[#F8F9FA] shadow-sm transition-colors hover:bg-brand-secondary"
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    {t.detail.orderNow}
                  </Link>
                )}
            </div>
          </div>

          {/* Safety Tips Card (Community Seller listings only) */}
          {!isOfficialProduct && (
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
          )}

          {/* Direct Inquiry Form (Official products only) OR Report Seller Card (Community Sellers) */}
          {isOfficialProduct ? (
            <section
              id="inquiry-section"
              className="rounded-lg border border-border bg-surface p-5 shadow-sm"
            >
              <h2 className="mb-3 text-sm font-bold text-ink-primary">
                {t.detail.sendDirectInquiry}
              </h2>
              <InquiryForm productId={product._id} productTitle={product.title} />
            </section>
          ) : (
            <ReportSellerCard
              productId={product._id}
              productTitle={product.title}
              sellerName={sellerName}
            />
          )}
        </aside>
      </div>

          {/* Similar Products with bottom View All Products button */}
      {similarQuery.data && similarQuery.data.length > 0 && (
        <section aria-labelledby="similar-heading" className="pt-2">
          <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
            <h2
              id="similar-heading"
              className="text-lg font-extrabold tracking-tight text-ink-primary sm:text-xl"
            >
              {t.detail.similarProducts}
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {similarQuery.data.map((p, idx) => (
              <ProductCard
                key={p._id}
                product={p}
                index={idx}
                sourceSection="similar_products"
                isRecommendation
              />
            ))}
          </div>
          <div className="mt-5 flex justify-center sm:mt-6">
            <Link
              href="/products"
              className="group inline-flex min-h-[38px] items-center gap-2 rounded-md border border-brand-primary/30 bg-surface px-5 py-2 text-xs font-bold text-brand-primary shadow-sm transition-all hover:border-brand-primary hover:bg-brand-primary hover:text-white hover:shadow-md sm:min-h-[44px] sm:px-7 sm:py-2.5 sm:text-sm"
            >
              <span>{t.home.viewAllProducts}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </section>
      )}
    </motion.div>
  );
}
