'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, AlertTriangle, CheckCircle2, Tag } from 'lucide-react';
import { API_BASE_URL, apiFetch, BD_DIVISIONS } from '@/lib/api';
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

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);
  const [deviceUploadCount, setDeviceUploadCount] = useState(0);

  useEffect(() => {
    setDeviceUploadCount(readRecentDeviceUploads().length);
  }, []);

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

      const res = await fetch(`${API_BASE_URL}/uploads/public-images`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        throw new Error(json.message || 'Image upload failed');
      }
      const uploaded = (json.data || []) as { key?: string; url: string; variants?: { thumb?: string; medium?: string } }[];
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
      setErrorMsg('Please upload at least one product photo.');
      return;
    }
    if (hasWarranty && (!warrantyDays || Number(warrantyDays) < 1)) {
      setErrorMsg(lang === 'bn' ? 'ওয়ারেন্টির দিন সংখ্যা লিখুন।' : 'Please enter the number of warranty days.');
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

      await apiFetch('/products/public-submit', {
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
          images,
        }),
      });
      setDeviceUploadCount(recordDeviceUpload());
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
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/products"
            className="inline-flex min-h-[40px] items-center rounded bg-brand-primary px-5 text-xs font-bold text-white hover:bg-brand-secondary"
          >
            {t.sell.browseBtn}
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedTitle(null);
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
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: MOTION_EASE }}
      className="w-full space-y-5"
    >
      {/* Header + 2-Month Auto-Unlist Warning */}
      <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-12">
        <div className="rounded border border-border bg-surface p-4 shadow-sm sm:p-5 lg:col-span-7">
          <h1 className="flex items-center gap-2 text-lg font-bold text-ink-primary sm:text-2xl">
            <Tag className="h-5 w-5 text-brand-primary sm:h-6 sm:w-6" aria-hidden="true" />
            {t.sell.heading}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary sm:text-sm">{t.sell.subheading}</p>
        </div>

        <div
          role="note"
          className="flex items-start gap-2.5 rounded border border-[#ADB5BD] bg-surface-warm p-4 text-ink-primary shadow-sm sm:gap-3 sm:p-5 lg:col-span-5"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#495057]" aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold">{t.sell.expiryWarningTitle}</p>
            <p className="mt-0.5 text-ink-secondary">{t.sell.expiryWarningBody}</p>
          </div>
        </div>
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
        <div role="alert" className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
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
          submitting={submitting}
          deviceLimitReached={deviceLimitReached}
        />
      </form>
    </motion.div>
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
