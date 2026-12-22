'use client';

import { Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, Copy, KeyRound, Tag, X } from 'lucide-react';
import { apiFetch, BD_DIVISIONS } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import { ProductCondition, ProductImageItem } from '@/types/marketplace';
import {
  FlatCategory,
  MAX_DEVICE_UPLOADS,
  readRecentDeviceUploads,
  recordDeviceUpload,
} from './sellHelpers';
import { SellSellerSection } from './SellSellerSection';
import { SellProductSection } from './SellProductSection';
import { SellSidebarSection } from './SellSidebarSection';

function PublicSellContent() {
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();
  const initialListingParam = searchParams.get('listingType');
  const defaultType: 'sell' | 'donate' = initialListingParam === 'donate' ? 'donate' : 'sell';

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'sell-page'],
    queryFn: () =>
      apiFetch<{ categories: FlatCategory[]; tree: FlatCategory[] }>('/categories').then((r) => r.data),
  });

  const [sellerName, setSellerName] = useState('');
  const [sellerMobile, setSellerMobile] = useState('');
  const [sellerWhatsapp, setSellerWhatsapp] = useState('');
  const [sellerEmail, setSellerEmail] = useState('');
  const [locationDivision, setLocationDivision] = useState('Dhaka');
  const [locationDistrict, setLocationDistrict] = useState('Dhaka');
  const [streetAddress, setStreetAddress] = useState('');

  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [childCategoryId, setChildCategoryId] = useState('');
  const [condition, setCondition] = useState<ProductCondition>('good');
  const [listingType, setListingType] = useState<'sell' | 'donate'>(defaultType);
  const [price, setPrice] = useState(defaultType === 'donate' ? '0' : '');
  const [priceOnRequest, setPriceOnRequest] = useState(false);
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('');

  useEffect(() => {
    const paramType = searchParams.get('listingType');
    if (paramType === 'donate') {
      setListingType('donate');
      setPrice('0');
      setPriceOnRequest(false);
      setDiscountValue('');
    } else if (paramType === 'sell') {
      setListingType('sell');
    }
  }, [searchParams]);

  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [hasWarranty, setHasWarranty] = useState(false);
  const [warrantyDays, setWarrantyDays] = useState('');
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>([{ key: '', value: '' }]);
  const [images, setImages] = useState<ProductImageItem[]>([]);
  const [managePassword, setManagePassword] = useState('');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);
  const [submittedProductCode, setSubmittedProductCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [deviceUploadCount, setDeviceUploadCount] = useState(0);
  const [showExpiryPopup, setShowExpiryPopup] = useState(false);

  useEffect(() => {
    setDeviceUploadCount(readRecentDeviceUploads().length);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const hidden = document.cookie
      .split(';')
      .some((c) => c.trim().startsWith('dn_hide_auto_unlist_notice=1'));
    if (hidden) return;

    setShowExpiryPopup(true);
    const timer = window.setTimeout(() => {
      setShowExpiryPopup(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, []);

  const dismissExpiryForever = () => {
    if (typeof document !== 'undefined') {
      document.cookie = 'dn_hide_auto_unlist_notice=1; max-age=31536000; path=/; SameSite=Lax';
    }
    setShowExpiryPopup(false);
  };

  const deviceLimitReached = deviceUploadCount >= MAX_DEVICE_UPLOADS;
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);
  const [dragOverImgIdx, setDragOverImgIdx] = useState<number | null>(null);

  const allCats = categoriesQuery.data?.categories || [];
  const topCats = allCats.filter((c) => !c.parentId);
  const subcategories = allCats.filter((c) => String(c.parentId) === String(categoryId));
  const childCategories = allCats.filter((c) => String(c.parentId) === String(subcategoryId));
  const districtOptions = BD_DIVISIONS[locationDivision] || [];

  const selectedCat = topCats.find((c) => c._id === categoryId);

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const formData = new FormData();
      const remaining = Math.max(1, 3 - images.length);
      Array.from(files)
        .slice(0, remaining)
        .forEach((f) => formData.append('images', f));

      const res = await apiFetch<
        { key?: string; url: string; variants?: { thumb?: string; medium?: string } }[]
      >('/uploads/public-images', {
        method: 'POST',
        body: formData,
      });
      const uploaded = res.data || [];
      setImages((prev) =>
        [
          ...prev,
          ...uploaded.map((u, idx) => ({
            url: u.url,
            key: u.key,
            variants: u.variants,
            isMain: prev.length === 0 && idx === 0,
          })),
        ].slice(0, 3)
      );
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (readRecentDeviceUploads().length >= MAX_DEVICE_UPLOADS) {
      setDeviceUploadCount(MAX_DEVICE_UPLOADS);
      setErrorMsg(
        lang === 'bn'
          ? 'এই ডিভাইস থেকে সর্বোচ্চ ১০টি পণ্য আপলোডের সীমা পূর্ণ হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।'
          : 'Upload limit reached: maximum 10 product uploads are allowed per device.'
      );
      return;
    }

    if (images.length === 0) {
      setErrorMsg(
        lang === 'bn'
          ? 'অন্তত একটি পণ্যের ছবি আপলোড করুন।'
          : 'Please upload at least one product photo.'
      );
      return;
    }
    if (hasWarranty && (!warrantyDays || Number(warrantyDays) < 1)) {
      setErrorMsg(lang === 'bn' ? 'ওয়ারেন্টির দিন সংখ্যা লিখুন।' : 'Please enter the number of warranty days.');
      return;
    }
    if (!managePassword || managePassword.length < 4) {
      setErrorMsg(
        lang === 'bn'
          ? 'পণ্য পরিচালনার জন্য কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।'
          : 'Please enter a product password of at least 4 characters.'
      );
      return;
    }

    const specRecord: Record<string, string> = {};
    for (const row of specs) {
      if (row.key.trim() && row.value.trim()) {
        specRecord[row.key.trim()] = row.value.trim();
      }
    }

    setSubmitting(true);
    try {
      const parsedPrice = listingType === 'donate' || priceOnRequest ? 0 : Number(price);
      const effectiveListingType: 'sell' | 'donate' =
        listingType === 'donate' || (!priceOnRequest && parsedPrice === 0) ? 'donate' : 'sell';

      const res = await apiFetch<{ productCode?: string }>('/products/public-submit', {
        method: 'POST',
        body: JSON.stringify({
          sellerName,
          sellerMobile,
          sellerWhatsapp: sellerWhatsapp || sellerMobile,
          sellerEmail,
          locationDivision,
          locationDistrict,
          streetAddress: streetAddress || undefined,
          title,
          titleBn: titleBn || undefined,
          categoryId,
          subcategoryId:
            childCategoryId && childCategoryId !== '__others__'
              ? childCategoryId
              : subcategoryId && subcategoryId !== '__others__'
              ? subcategoryId
              : null,
          condition,
          listingType: effectiveListingType,
          hasWarranty,
          warrantyDays: hasWarranty ? Math.max(1, Math.round(Number(warrantyDays))) : null,
          priceType: effectiveListingType === 'donate' ? 'fixed' : priceOnRequest ? 'on_request' : 'fixed',
          price: effectiveListingType === 'donate' ? 0 : priceOnRequest ? null : parsedPrice,
          discountType: effectiveListingType === 'donate' ? 'percent' : discountType,
          discountValue:
            effectiveListingType === 'donate' || priceOnRequest || !discountValue
              ? 0
              : Math.max(0, Number(discountValue)),
          discountPercent:
            effectiveListingType === 'donate' || priceOnRequest || !discountValue
              ? 0
              : discountType === 'percent'
              ? Math.min(99, Math.max(0, Number(discountValue)))
              : parsedPrice > 0
              ? Math.min(99, Math.round((Math.max(0, Number(discountValue)) / parsedPrice) * 100))
              : 0,
          availability: 'in_stock',
          inventoryQuantity: 1,
          shortDescription: shortDescription || undefined,
          description,
          specifications: specRecord,
          deliveryAvailable,
          managePassword,
          images,
        }),
      });
      setDeviceUploadCount(recordDeviceUpload());
      setSubmittedProductCode(res.data?.productCode || null);
      setSubmittedTitle(title);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedTitle) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: MOTION_EASE }}
        className="mx-auto max-w-2xl rounded border border-border bg-surface p-8 text-center shadow-sm"
      >
        <CheckCircle2 className="mx-auto h-12 w-12 text-brand-primary" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold text-ink-primary">{t.sell.successTitle}</h1>
        <p className="mt-2 text-sm text-ink-secondary">{t.sell.successBody}</p>

        {submittedProductCode && (
          <div className="mx-auto mt-6 max-w-md rounded-md border border-border bg-input p-4 text-left shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
              <KeyRound className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              {lang === 'bn' ? 'আপনার প্রোডাক্ট আইডি (সংরক্ষণ করুন)' : 'Your Product ID (Save this)'}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2 rounded border border-border bg-surface px-3 py-2.5">
              <span className="font-mono text-lg font-extrabold tracking-widest text-ink-primary tabular-nums">
                {submittedProductCode}
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(submittedProductCode);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  } catch {
                    // ignore clipboard errors
                  }
                }}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-border bg-surface-warm px-2.5 text-xs font-bold text-ink-primary hover:border-brand-primary"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode
                  ? lang === 'bn'
                    ? 'কপি হয়েছে'
                    : 'Copied'
                  : lang === 'bn'
                  ? 'কপি'
                  : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
              {lang === 'bn'
                ? 'এই প্রোডাক্ট আইডি এবং আপনার দেওয়া পাসওয়ার্ড ব্যবহার করে যেকোনো সময় পণ্যের অবস্থা দেখতে, সম্পাদনা করতে, আনলিস্ট করতে বা মুছে ফেলতে পারবেন।'
                : 'Keep this Product ID and your password safe. Use them anytime on Manage Products to check status, edit, unlist, or delete your listing.'}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {submittedProductCode && (
            <Link
              href={`/manage-products?productId=${encodeURIComponent(submittedProductCode)}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-brand-primary px-5 text-xs font-bold text-white hover:bg-brand-secondary"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'bn' ? 'পণ্য পরিচালনা' : 'Manage Product'}
            </Link>
          )}
          <Link
            href="/products"
            className="inline-flex min-h-[40px] items-center rounded border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
          >
            {t.sell.browseBtn}
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedTitle(null);
              setSubmittedProductCode(null);
              setCopiedCode(false);
              setManagePassword('');
              setTitle('');
              setTitleBn('');
              setShortDescription('');
              setDescription('');
              setListingType(defaultType);
              setPrice(defaultType === 'donate' ? '0' : '');
              setPriceOnRequest(false);
              setDiscountType('percent');
              setDiscountValue('');
              setHasWarranty(false);
              setWarrantyDays('');
              setSpecs([{ key: '', value: '' }]);
              setImages([]);
            }}
            className="inline-flex min-h-[40px] items-center rounded border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
          >
            {t.sell.postAnotherBtn}
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <>
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showExpiryPopup && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25, ease: MOTION_EASE }}
                className="fixed right-4 top-20 z-50 w-[min(360px,calc(100vw-2rem))] rounded-md border border-[#989a9e] bg-surface p-4 text-ink-primary shadow-xl"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#545659]" aria-hidden="true" />
                    <div className="text-xs leading-relaxed">
                      <p className="font-bold">{t.sell.expiryWarningTitle}</p>
                      <p className="mt-0.5 text-ink-secondary">{t.sell.expiryWarningBody}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExpiryPopup(false)}
                    aria-label="Close notice"
                    className="shrink-0 rounded p-0.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex justify-end border-t border-border pt-2">
                  <button
                    type="button"
                    onClick={dismissExpiryForever}
                    className="text-[11px] font-bold text-ink-secondary underline underline-offset-2 transition-colors hover:text-ink-primary"
                  >
                    {lang === 'bn' ? 'আর দেখাবেন না' : "Don't show again"}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: MOTION_EASE }}
        className="w-full space-y-5"
      >

      {/* Full-Width Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-lg font-bold text-ink-primary sm:text-2xl">
            <Tag className="h-5 w-5 text-brand-primary sm:h-6 sm:w-6" aria-hidden="true" />
            {t.sell.heading}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary sm:text-sm">{t.sell.subheading}</p>
        </div>
        <Link
          href="/manage-products"
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded border border-border bg-input px-3.5 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm"
        >
          <KeyRound className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
          {lang === 'bn' ? 'পণ্য পরিচালনা' : 'Manage Product'}
        </Link>
      </div>

      {deviceLimitReached && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'bn'
              ? 'সতর্কতা: এই ডিভাইস থেকে সর্বোচ্চ ১০টি পণ্য আপলোডের সীমা পূর্ণ হয়েছে।'
              : 'Rate limit reached: This device has reached the maximum limit of 10 product uploads.'}
          </span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Close error"
            className="shrink-0 rounded p-0.5 text-rose-700 hover:bg-rose-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left Main Form (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          <SellSellerSection
            sellerName={sellerName}
            setSellerName={setSellerName}
            sellerMobile={sellerMobile}
            setSellerMobile={setSellerMobile}
            sellerWhatsapp={sellerWhatsapp}
            setSellerWhatsapp={setSellerWhatsapp}
            sellerEmail={sellerEmail}
            setSellerEmail={setSellerEmail}
            locationDivision={locationDivision}
            setLocationDivision={setLocationDivision}
            locationDistrict={locationDistrict}
            setLocationDistrict={setLocationDistrict}
            districtOptions={districtOptions}
            streetAddress={streetAddress}
            setStreetAddress={setStreetAddress}
          />

          <SellProductSection
            title={title}
            setTitle={setTitle}
            titleBn={titleBn}
            setTitleBn={setTitleBn}
            categoryId={categoryId}
            setCategoryId={setCategoryId}
            subcategoryId={subcategoryId}
            setSubcategoryId={setSubcategoryId}
            childCategoryId={childCategoryId}
            setChildCategoryId={setChildCategoryId}
            allCats={allCats}
            topCats={topCats}
            subcategories={subcategories}
            childCategories={childCategories}
            selectedCat={selectedCat}
            condition={condition}
            setCondition={setCondition}
            shortDescription={shortDescription}
            setShortDescription={setShortDescription}
            description={description}
            setDescription={setDescription}
            specs={specs}
            setSpecs={setSpecs}
          />
        </div>

        <SellSidebarSection
          listingType={listingType}
          setListingType={setListingType}
          price={price}
          setPrice={setPrice}
          priceOnRequest={priceOnRequest}
          setPriceOnRequest={setPriceOnRequest}
          discountType={discountType}
          setDiscountType={setDiscountType}
          discountValue={discountValue}
          setDiscountValue={setDiscountValue}
          deliveryAvailable={deliveryAvailable}
          setDeliveryAvailable={setDeliveryAvailable}
          hasWarranty={hasWarranty}
          setHasWarranty={setHasWarranty}
          warrantyDays={warrantyDays}
          setWarrantyDays={setWarrantyDays}
          images={images}
          setImages={setImages}
          draggedImgIdx={draggedImgIdx}
          setDraggedImgIdx={setDraggedImgIdx}
          dragOverImgIdx={dragOverImgIdx}
          setDragOverImgIdx={setDragOverImgIdx}
          uploading={uploading}
          handleImageUpload={handleImageUpload}
          managePassword={managePassword}
          setManagePassword={setManagePassword}
          submitting={submitting}
          deviceLimitReached={deviceLimitReached}
        />
      </form>
      </motion.div>
    </>
  );
}

export function SellPageClient() {
  return (
    <Suspense
      fallback={
        <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
          Loading...
        </div>
      }
    >
      <PublicSellContent />
    </Suspense>
  );
}
