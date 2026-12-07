'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  ShieldAlert,
  Store,
  Truck,
} from 'lucide-react';
import { apiFetch, formatBdtPrice, getAvailabilityLabel, resolveAssetUrl } from '@/lib/api';
import { ProductItem } from '@/types/marketplace';
import { trackEvent, flushBehaviorEvents } from '@/lib/tracker';
import { useMarketplaceUi } from './Providers';
import { InquiryForm } from './InquiryForm';
import { ReportSellerCard } from './ReportSellerForm';
import { ProductCard } from './ProductCard';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';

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
      ? `হ্যালো! আমি দেয়নে মার্কেটপ্লেসে "${product.title}" পণ্যটি সম্পর্কে জানতে আগ্রহী। এটি কি এখনো পাওয়া যাবে?`
      : `Hello! I am interested in "${product.title}" listed on DeyNey Marketplace. Is it still available?`;
  const whatsappHref = normalizedWaDigits
    ? `https://wa.me/${normalizedWaDigits}?text=${encodeURIComponent(whatsappDefaultMessage)}`
    : undefined;

  const conditionLabels: Record<string, string> = {
    new: t.catalog.condNew,
    like_new: t.catalog.condLikeNew,
    good: t.catalog.condGood,
    fair: t.catalog.condFair,
    used: t.catalog.condUsed,
  };
  const isFree = product.listingType === 'donate' || product.price === 0;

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
  const avail = getAvailabilityLabel(product.availability, lang);
  const specs = product.specifications ? Object.entries(product.specifications) : [];

  return (
    <div className="space-y-6">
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
          className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.detail.back}</span>
        </button>
      </div>

      {/* Bikroy-inspired 2-column layout: Left Gallery + Details (8 cols), Right Seller & Actions (4 cols) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN */}
        <div className="space-y-5 lg:col-span-8">
          {/* Main Gallery Card */}
          <div className="rounded border border-border bg-surface p-3 shadow-sm">
            <div className="relative aspect-[16/10] overflow-hidden rounded bg-surface-warm">
              <img
                src={resolveAssetUrl(activeImg.url)}
                alt={activeImg.alt || product.title}
                className="h-full w-full object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/images/product-placeholder.svg';
                }}
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => setSelectedIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded bg-black/55 text-white hover:bg-black/75"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setSelectedIdx((i) => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded bg-black/55 text-white hover:bg-black/75"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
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
                    className={`h-16 w-20 shrink-0 overflow-hidden rounded border-2 ${
                      i === selectedIdx ? 'border-brand-primary' : 'border-border opacity-75 hover:opacity-100'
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

          {/* Product Info, Specs, Store Address & Description */}
          <div className="rounded border border-border bg-surface p-6 shadow-sm space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-xs font-semibold ${
                    avail.tone === 'success'
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                      : avail.tone === 'warning'
                      ? 'border border-amber-200 bg-amber-50 text-amber-800'
                      : 'border border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {avail.label}
                </span>
                {product.condition && (
                  <span className="inline-flex items-center rounded border border-border bg-surface-warm px-2.5 py-0.5 text-xs font-semibold text-ink-primary">
                    {conditionLabels[product.condition] || product.condition}
                  </span>
                )}
                {product.listingType === 'deal' && (
                  <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    {t.detail.greatDealBadge}
                  </span>
                )}
                {product.listingType === 'donate' && (
                  <span className="inline-flex items-center rounded border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
                    {t.detail.giveForFreeBadge}
                  </span>
                )}
                {product.deliveryAvailable && (
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <Truck className="h-3 w-3" aria-hidden="true" />
                    {t.detail.deliveryAvailable}
                  </span>
                )}
                {typeof product.inventoryQuantity === 'number' && product.inventoryQuantity > 0 && (
                  <span className="inline-flex items-center rounded border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                    {product.inventoryQuantity}
                    {lang === 'bn' ? t.detail.inStockUnit : ` ${t.detail.inStockUnit}`}
                  </span>
                )}
                {isOfficialProduct && (
                  <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2 py-0.5 text-xs font-semibold text-ink-primary shadow-sm">
                    <img src="/images/dnm-badge.png" alt="DeyNey Official" className="h-4 w-auto object-contain" />
                    {t.detail.officialBadge}
                  </span>
                )}
              </div>

              {(categoryObj || subcategoryObj) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-brand-primary">
                  {categoryObj && (
                    <Link href={`/categories/${categoryObj.slug}`} className="hover:underline">
                      {lang === 'bn' && categoryObj.nameBn ? categoryObj.nameBn : categoryObj.name}
                    </Link>
                  )}
                  {subcategoryObj && (
                    <>
                      <span className="text-ink-secondary">/</span>
                      <Link href={`/categories/${subcategoryObj.slug}`} className="hover:underline">
                        {lang === 'bn' && subcategoryObj.nameBn ? subcategoryObj.nameBn : subcategoryObj.name}
                      </Link>
                    </>
                  )}
                </div>
              )}

              <h1 className="mt-1.5 text-2xl font-bold text-ink-primary">
                {lang === 'bn' && product.titleBn ? product.titleBn : product.title}
              </h1>
              {product.titleBn && lang !== 'bn' && (
                <p className="mt-0.5 text-sm font-medium text-ink-secondary">{product.titleBn}</p>
              )}
              <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-secondary">
                <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {[
                  product.streetAddress,
                  vendorObj?.area,
                  localizeDistrict(vendorObj?.district || product.locationDistrict || 'Dhaka', lang),
                  product.locationDivision ? localizeDivision(product.locationDivision, lang) : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>

            {product.shortDescription && product.shortDescription.trim() !== product.description.trim() && (
              <p className="rounded border border-border bg-surface-warm/60 px-3.5 py-2.5 text-sm font-medium text-ink-primary">
                {product.shortDescription}
              </p>
            )}

            {/* 2-Column Specifications Grid (Bikroy style) */}
            {specs.length > 0 && (
              <dl className="grid gap-x-8 gap-y-3 border-t border-border pt-4 sm:grid-cols-2 text-sm">
                {specs.map(([k, v]) => (
                  <div key={k} className="flex flex-col">
                    <dd className="font-semibold text-ink-primary">{String(v)}</dd>
                    <dt className="text-[11px] uppercase tracking-wider text-ink-secondary">{k}</dt>
                  </div>
                ))}
              </dl>
            )}

            {/* Expandable Store Address */}
            {vendorObj && (
              <div className="flex items-center justify-between border-y border-border py-3 text-sm">
                <span className="inline-flex items-center gap-2 font-medium text-ink-primary">
                  <Store className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  {t.detail.storeAddress}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddress((s) => !s)}
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  {showAddress ? t.detail.hide : t.detail.show}
                </button>
              </div>
            )}
            {showAddress && vendorObj && (
              <p className="rounded bg-surface-warm p-3 text-xs text-ink-secondary">
                {vendorObj.address ||
                  `${vendorObj.area || ''} ${localizeDistrict(vendorObj.district || 'Dhaka', lang)}`}
                {vendorObj.businessHours ? ` · ${t.detail.hoursPrefix}: ${vendorObj.businessHours}` : ''}
              </p>
            )}

            {/* Description */}
            <div>
              <h2 className="text-sm font-bold text-ink-primary">{t.detail.description}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                {product.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setShowContact(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded bg-brand-primary px-5 text-xs font-bold text-white hover:bg-brand-secondary"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                {t.detail.showContact}
              </button>
              {isOfficialProduct ? (
                <a
                  href="#inquiry-section"
                  className="inline-flex min-h-[42px] items-center rounded border border-brand-primary bg-surface px-5 text-xs font-bold text-brand-primary hover:bg-emerald-50"
                >
                  {t.detail.sendInquiry}
                </a>
              ) : (
                <a
                  href="#report-seller-section"
                  className="inline-flex min-h-[42px] items-center rounded border border-rose-200 bg-rose-50 px-5 text-xs font-bold text-danger hover:bg-rose-100"
                >
                  {t.detail.reportSellerBtn}
                </a>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Price & Callback Card */}
          <div className="rounded border border-border bg-surface p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className={`text-2xl font-extrabold tabular-nums ${isFree ? 'text-purple-700' : 'text-brand-primary'}`}>
                  {isFree ? t.card.giveForFree : formatBdtPrice(product.price, product.priceType, lang)}
                </p>
                {!isFree &&
                  ((product.discountType === 'fixed' && Number(product.discountValue) > 0) ||
                    Number(product.discountPercent) > 0) && (
                    <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                      {product.discountType === 'fixed' && Number(product.discountValue) > 0
                        ? `-৳${product.discountValue}`
                        : `-${product.discountPercent}%`}
                    </span>
                  )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {product.listingType === 'donate' && (
                  <img
                    src="/images/csr-badge.webp"
                    alt="CSR Give for Free"
                    title="CSR · Give for Free"
                    className="h-6 w-auto object-contain"
                  />
                )}
                {product.ownershipType === 'admin' && (
                  <img
                    src="/images/dnm-badge.png"
                    alt="DeyNey Official"
                    title="DeyNey Official Product"
                    className="h-6 w-auto object-contain"
                  />
                )}
              </div>
            </div>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {isFree
                ? t.detail.freeGiveaway
                : product.priceType === 'fixed'
                ? t.detail.fixedPrice
                : product.priceType === 'starting'
                ? t.detail.startingPrice
                : t.detail.quotePrice}
            </p>
            {isOfficialProduct ? (
              <a
                href="#inquiry-section"
                className="mt-4 flex min-h-[40px] w-full items-center justify-center rounded border border-brand-primary text-xs font-bold text-brand-primary hover:bg-emerald-50"
              >
                {t.detail.requestCallback}
              </a>
            ) : (
              whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 flex min-h-[40px] w-full items-center justify-center rounded border border-emerald-300 bg-emerald-50 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  {t.detail.chatSeller}
                </a>
              )
            )}
          </div>

          {/* Seller Card */}
          <div className="rounded border border-border bg-surface p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-3">
              {product.ownershipType === 'admin' ? (
                <span className="flex h-11 w-11 items-center justify-center rounded border border-border bg-surface-warm p-1">
                  <img src="/images/deyney-icon.png" alt="DeyNey" className="h-8 w-8 object-contain" />
                </span>
              ) : vendorObj?.logoUrl ? (
                <img
                  src={resolveAssetUrl(vendorObj.logoUrl)}
                  alt={sellerName}
                  className="h-11 w-11 rounded border border-border object-cover"
                />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded bg-emerald-50 text-brand-primary">
                  <Store className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink-primary">{sellerName}</p>
                <p className="text-xs text-ink-secondary">
                  {localizeDistrict(product.locationDistrict || vendorObj?.district || 'Dhaka', lang)}
                </p>
              </div>
            </div>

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
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded bg-brand-primary text-xs font-bold text-white hover:bg-brand-secondary"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                {showContact ? sellerPhone : t.detail.showContact}
              </button>
            )}

            {showContact && (whatsappHref || sellerEmail) && (
              <div className="space-y-1.5 rounded border border-border bg-surface-warm p-3 text-xs">
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-semibold text-emerald-700 hover:underline"
                  >
                    WhatsApp: {sellerWhatsapp}
                  </a>
                )}
                {sellerEmail && <p className="text-ink-secondary">Email: {sellerEmail}</p>}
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
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded border border-border bg-surface-warm text-xs font-bold text-ink-primary hover:border-brand-primary hover:text-brand-primary"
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
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded border border-emerald-300 bg-emerald-50 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                <MessageCircle className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                {t.detail.chatSeller}
              </a>
            )}
          </div>

          {/* Safety Tips Card */}
          <div className="rounded border border-border bg-surface p-5 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink-primary">
              <ShieldAlert className="h-4 w-4 text-accent" aria-hidden="true" />
              {t.detail.safetyTips}
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-ink-secondary">
              <li>{t.detail.tip1}</li>
              <li>{t.detail.tip2}</li>
              <li>{t.detail.tip3}</li>
            </ul>
          </div>

          {/* Direct Inquiry Form (Admin/Official products only) OR Seller Report (Community Sellers) */}
          {isOfficialProduct ? (
            <section id="inquiry-section" className="rounded border border-border bg-surface p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-ink-primary">{t.detail.sendDirectInquiry}</h2>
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

      {/* ONLY Similar Products */}
      {similarQuery.data && similarQuery.data.length > 0 && (
        <section aria-labelledby="similar-heading">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="similar-heading" className="text-xl font-bold text-ink-primary">
              {t.detail.similarProducts}
            </h2>
            <Link
              href="/products"
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              {t.home.viewAllProducts} →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similarQuery.data.map((p, idx) => (
              <ProductCard key={p._id} product={p} index={idx} sourceSection="similar_products" isRecommendation />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
