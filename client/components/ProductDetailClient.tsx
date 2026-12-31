'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { apiFetch, getDiscountedPrice } from '@/lib/api';
import { ProductItem } from '@/types/marketplace';
import { trackEvent, flushBehaviorEvents } from '@/lib/tracker';
import { useMarketplaceUi } from './Providers';
import { ProductCard } from './ProductCard';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { prepareRichHtmlForDisplay } from '@/lib/sanitizeHtml';
import { MOTION_EASE } from './MotionPrimitives';
import { ProductDetailGallery } from './product/ProductDetailGallery';
import { ProductDetailSidebar } from './product/ProductDetailSidebar';
import { ConditionIcon } from './product/ConditionIcon';

export function ProductDetailClient({
  product,
}: {
  product: ProductItem;
  relatedCategoryProducts?: ProductItem[];
}) {
  const router = useRouter();
  const { openChatForProduct } = useMarketplaceUi();
  const { lang, t } = useLanguage();
  const [showContact, setShowContact] = useState(false);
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
      : [{ url: '/images/product-placeholder.svg', alt: product.title, isMain: true }];
  const specs = product.specifications ? Object.entries(product.specifications) : [];
  const trail =
    product.categoryTrail && product.categoryTrail.length > 0
      ? product.categoryTrail
      : ([categoryObj, subcategoryObj].filter(Boolean) as {
          _id: string;
          name: string;
          nameBn?: string;
          slug: string;
        }[]);
  const trailBrand = trail[3] || null;
  const trailModel = trail[4] || null;
  const existingSpecKeys = new Set(specs.map(([k]) => k.trim().toLowerCase()));
  const mergedSpecs: [string, unknown][] = [
    ...(trailBrand && !existingSpecKeys.has('brand')
      ? ([[lang === 'bn' ? 'ব্র্যান্ড' : 'Brand', lang === 'bn' && trailBrand.nameBn ? trailBrand.nameBn : trailBrand.name]] as [string, unknown][])
      : []),
    ...(trailModel && !existingSpecKeys.has('model')
      ? ([[lang === 'bn' ? 'মডেল' : 'Model', lang === 'bn' && trailModel.nameBn ? trailModel.nameBn : trailModel.name]] as [string, unknown][])
      : []),
    ...specs,
  ];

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
          <ProductDetailGallery
            images={images}
            title={lang === 'bn' && product.titleBn ? product.titleBn : product.title}
          />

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
                      title="DeyNey Mart Product"
                      className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm"
                    >
                      <img
                        src="/images/dnm-badge.png"
                        alt="DeyNey Mart"
                        className="h-5 w-auto object-contain"
                      />
                    </span>
                  )}
                </div>
              )}

              {trail.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-brand-primary">
                  {trail.map((node, idx) => (
                    <span key={node._id} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="text-ink-secondary">/</span>}
                      <Link
                        href={`/products?category=${encodeURIComponent(node.slug)}`}
                        className="hover:underline"
                      >
                        {lang === 'bn' && node.nameBn ? node.nameBn : node.name}
                      </Link>
                    </span>
                  ))}
                </div>
              )}

              <h1 className="mt-1.5 text-lg font-extrabold tracking-tight text-ink-primary sm:text-2xl">
                {lang === 'bn' && product.titleBn ? product.titleBn : product.title}
              </h1>

              {(formattedPublishedDate || product.condition) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-secondary">
                  {formattedPublishedDate && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                      {t.detail.listedOn}: {formattedPublishedDate}
                    </span>
                  )}
                  {formattedPublishedDate && product.condition && (
                    <span className="hidden h-3.5 w-px bg-border sm:inline-block" aria-hidden="true" />
                  )}
                  {product.condition && (
                    <span className="inline-flex items-center gap-1.5">
                      <ConditionIcon condition={product.condition} className="h-4 w-4 text-brand-primary" />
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
                          )[product.condition] || product.condition}
                        </strong>
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {product.shortDescription &&
              product.shortDescription.trim() !== product.description.trim() && (
                <p className="rounded-md border border-border bg-surface-warm/60 px-4 py-3 text-sm font-medium text-ink-primary">
                  {product.shortDescription}
                </p>
              )}

            {/* Specifications Grid */}
            {mergedSpecs.length > 0 && (
              <div className="border-t border-border pt-5">
                <h2 className="mb-3 text-sm font-bold text-ink-primary">
                  {t.detail.specifications}
                </h2>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {mergedSpecs.map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-md border border-border/80 bg-input/90 px-3.5 py-2.5"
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
                <h2 className="text-sm font-bold text-ink-primary sm:text-base">{t.detail.description}</h2>
                <div
                  className="rich-content mt-2 text-sm leading-relaxed text-ink-secondary sm:text-[15.5px]"
                  dangerouslySetInnerHTML={{
                    __html: prepareRichHtmlForDisplay(product.description || ''),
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
                        ? 'সরাসরি দেখা করে নিতে হবে'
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
        <ProductDetailSidebar
          product={product}
          isOfficialProduct={isOfficialProduct}
          isFree={isFree}
          hasDiscount={hasDiscount}
          discountLabel={discountLabel}
          discountInfo={discountInfo}
          sellerName={sellerName}
          fullLocationText={fullLocationText}
          sellerPhone={sellerPhone}
          sellerEmail={sellerEmail}
          whatsappHref={whatsappHref || null}
          showContact={showContact}
          setShowContact={setShowContact}
          vendorObj={vendorObj || null}
          categoryObj={categoryObj}
          openChatForProduct={openChatForProduct}
        />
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
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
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
