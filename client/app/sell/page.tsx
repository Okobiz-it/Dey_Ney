'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  GripVertical,
  ImagePlus,
  Loader2,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  API_BASE_URL,
  apiFetch,
  BD_DIVISION_NAMES,
  BD_DIVISIONS,
  resolveAssetUrl,
} from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import { CategoryItem, ProductCondition, ProductImageItem } from '@/types/marketplace';

interface FlatCategory extends CategoryItem {
  attributeSchema?: string[];
}

const MAX_DEVICE_UPLOADS = 10;
const DEVICE_UPLOAD_WINDOW_MS = 24 * 60 * 60 * 1000;
const DEVICE_UPLOAD_KEY = 'bh_sell_uploads_v1';

function readRecentDeviceUploads(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DEVICE_UPLOAD_KEY);
    const parsed = raw ? (JSON.parse(raw) as number[]) : [];
    const cutoff = Date.now() - DEVICE_UPLOAD_WINDOW_MS;
    const active = Array.isArray(parsed)
      ? parsed.filter((ts) => typeof ts === 'number' && ts > cutoff)
      : [];
    window.localStorage.setItem(DEVICE_UPLOAD_KEY, JSON.stringify(active));
    return active;
  } catch {
    return [];
  }
}

function recordDeviceUpload(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const next = [...readRecentDeviceUploads(), Date.now()];
    window.localStorage.setItem(DEVICE_UPLOAD_KEY, JSON.stringify(next));
    return next.length;
  } catch {
    return 0;
  }
}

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
          {/* Section 1: Seller Contact & Address */}
          <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
            <h2 className="border-b border-border pb-2.5 text-base font-bold text-ink-primary">
              {t.sell.step1}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sell-name" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.nameLabel}
                </label>
                <input
                  id="sell-name"
                  type="text"
                  required
                  placeholder={t.sell.namePlaceholder}
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-mobile" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.mobileLabel}
                </label>
                <input
                  id="sell-mobile"
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={sellerMobile}
                  onChange={(e) => setSellerMobile(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-whatsapp" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.whatsappLabel}
                </label>
                <input
                  id="sell-whatsapp"
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={sellerWhatsapp}
                  onChange={(e) => setSellerWhatsapp(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-email" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.emailLabel}
                </label>
                <input
                  id="sell-email"
                  type="email"
                  placeholder="you@example.com"
                  value={sellerEmail}
                  onChange={(e) => setSellerEmail(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
              <div>
                <label htmlFor="sell-division" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.divisionLabel}
                </label>
                <ScrollableSelect
                  id="sell-division"
                  value={locationDivision}
                  onValueChange={(nextDiv) => {
                    setLocationDivision(nextDiv);
                    const firstDist = (BD_DIVISIONS[nextDiv] || ['Dhaka'])[0];
                    setLocationDistrict(firstDist);
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-background text-sm"
                  options={BD_DIVISION_NAMES.map((div) => ({
                    value: div,
                    label: localizeDivision(div, lang),
                  }))}
                />
              </div>

              <div>
                <label htmlFor="sell-district" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.districtLabel}
                </label>
                <ScrollableSelect
                  id="sell-district"
                  value={locationDistrict}
                  onValueChange={setLocationDistrict}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-background text-sm"
                  options={(BD_DIVISIONS[locationDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                    value: d,
                    label: localizeDistrict(d, lang),
                  }))}
                />
              </div>

              <div>
                <label htmlFor="sell-street" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.streetLabel}
                </label>
                <input
                  id="sell-street"
                  type="text"
                  placeholder={t.sell.streetPlaceholder}
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Product Information & Specs */}
          <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
            <h2 className="border-b border-border pb-2.5 text-base font-bold text-ink-primary">
              {t.sell.step2}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sell-title" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.productName}
                </label>
                <input
                  id="sell-title"
                  type="text"
                  required
                  minLength={3}
                  placeholder={t.sell.productNamePlaceholder}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-title-bn" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.productNameBn}
                </label>
                <input
                  id="sell-title-bn"
                  type="text"
                  placeholder={t.sell.productNameBnPlaceholder}
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-cat" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.category}
                </label>
                <ScrollableSelect
                  id="sell-cat"
                  required
                  value={categoryId}
                  onValueChange={(val) => {
                    setCategoryId(val);
                    setSubcategoryId('');
                    setChildCategoryId('');
                    if (val) {
                      const cat = allCats.find((c) => c._id === val);
                      if (cat?.attributeSchema?.length && specs.every((s) => !s.key.trim() && !s.value.trim())) {
                        setSpecs(cat.attributeSchema.map((k) => ({ key: k, value: '' })));
                      }
                    }
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-background text-sm"
                  placeholder={t.sell.selectCategory}
                  options={[
                    { value: '', label: t.sell.selectCategory },
                    ...topCats.map((c) => ({
                      value: c._id,
                      label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                    })),
                  ]}
                />
              </div>

              {categoryId && (
                <div>
                  <label htmlFor="sell-subcat" className="block text-xs font-semibold text-ink-primary">
                    {t.sell.subcategory}
                  </label>
                  <ScrollableSelect
                    id="sell-subcat"
                    value={subcategoryId}
                    onValueChange={(val) => {
                      setSubcategoryId(val);
                      setChildCategoryId('');
                    }}
                    className="mt-1"
                    buttonClassName="min-h-[40px] bg-background text-sm"
                    options={[
                      {
                        value: '',
                        label:
                          lang === 'bn'
                            ? `${selectedCat?.nameBn || selectedCat?.name || ''}-এর সব`
                            : `All in ${selectedCat?.name}`,
                      },
                      ...subcategories.map((sub) => ({
                        value: sub._id,
                        label: lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name,
                      })),
                      {
                        value: '__others__',
                        label: lang === 'bn' ? 'অন্যান্য' : 'Others',
                      },
                    ]}
                  />
                </div>
              )}

              {subcategoryId && subcategoryId !== '__others__' && (
                <div>
                  <label htmlFor="sell-childcat" className="block text-xs font-semibold text-ink-primary">
                    {t.sell.childCategory}
                  </label>
                  <ScrollableSelect
                    id="sell-childcat"
                    value={childCategoryId}
                    onValueChange={setChildCategoryId}
                    className="mt-1"
                    buttonClassName="min-h-[40px] bg-background text-sm"
                    options={[
                      { value: '', label: t.sell.allOption },
                      ...childCategories.map((child) => ({
                        value: child._id,
                        label: lang === 'bn' && child.nameBn ? child.nameBn : child.name,
                      })),
                      {
                        value: '__others__',
                        label: lang === 'bn' ? 'অন্যান্য' : 'Others',
                      },
                    ]}
                  />
                </div>
              )}

              <div>
                <label htmlFor="sell-condition" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.condition}
                </label>
                <ScrollableSelect
                  id="sell-condition"
                  value={condition}
                  onValueChange={(val) => setCondition(val as ProductCondition)}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-background text-sm"
                  options={[
                    { value: 'new', label: t.sell.condNewOpt },
                    { value: 'like_new', label: t.sell.condLikeNewOpt },
                    { value: 'good', label: t.sell.condGoodOpt },
                    { value: 'fair', label: t.sell.condFairOpt },
                    { value: 'used', label: t.sell.condUsedOpt },
                  ]}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sell-short" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.shortSummary}
                </label>
                <input
                  id="sell-short"
                  type="text"
                  maxLength={400}
                  placeholder={t.sell.shortSummaryPlaceholder}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sell-desc" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.description}
                </label>
                <textarea
                  id="sell-desc"
                  rows={5}
                  required
                  minLength={10}
                  placeholder={t.sell.descPlaceholder}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background p-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              {/* Specifications */}
              <div className="space-y-2.5 sm:col-span-2 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink-primary">
                    {t.sell.specsOptional}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> {t.sell.addAttribute}
                  </button>
                </div>
                {specs.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      placeholder={t.sell.attrKeyPlaceholder}
                      value={row.key}
                      onChange={(e) =>
                        setSpecs((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      className="col-span-5 min-h-[38px] rounded border border-border bg-background px-2.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder={t.sell.attrValPlaceholder}
                      value={row.value}
                      onChange={(e) =>
                        setSpecs((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                        )
                      }
                      className="col-span-6 min-h-[38px] rounded border border-border bg-background px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      aria-label="Remove specification"
                      onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 flex items-center justify-center rounded border border-border text-danger hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right Sidebar (4 cols): Pricing, Photos, Submit */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
            <h2 className="border-b border-border pb-2.5 text-base font-bold text-ink-primary">
              {t.sell.pricingHeading}
            </h2>

            <div>
              <label htmlFor="sell-type" className="block text-xs font-semibold text-ink-primary">
                {t.sell.listingType}
              </label>
              <ScrollableSelect
                id="sell-type"
                value={listingType}
                onValueChange={(val) => {
                  const nextVal = val as 'sell' | 'donate';
                  setListingType(nextVal);
                  if (nextVal === 'donate') {
                    setPrice('0');
                    setPriceOnRequest(false);
                    setDiscountValue('');
                  }
                }}
                className="mt-1"
                buttonClassName="min-h-[40px] bg-background text-sm"
                options={[
                  { value: 'sell', label: t.sell.sellOpt },
                  { value: 'donate', label: t.sell.donateOpt },
                ]}
              />
            </div>

            {listingType !== 'donate' && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="sell-price" className="block text-xs font-semibold text-ink-primary">
                    {t.sell.priceBdt}
                  </label>
                  <input
                    id="sell-price"
                    type={priceOnRequest ? 'text' : 'number'}
                    min={0}
                    disabled={priceOnRequest}
                    required={!priceOnRequest}
                    placeholder="4500"
                    value={priceOnRequest ? (lang === 'bn' ? 'আলোচনা সাপেক্ষে' : 'Price on request') : price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60 focus:border-brand-primary focus:outline-none"
                  />
                  {!priceOnRequest && price !== '' && Number(price) === 0 && (
                    <p className="mt-1 text-[11px] font-medium text-ink-secondary">
                      {lang === 'bn'
                        ? 'দাম ০ দিলে এটি "ফ্রি দিন (ডোনেট)" হিসেবে প্রকাশিত হবে।'
                        : 'Setting price to 0 will list this product as Give for free (Donate).'}
                    </p>
                  )}
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                    <input
                      type="checkbox"
                      checked={priceOnRequest}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPriceOnRequest(checked);
                        if (checked) {
                          setDiscountValue('');
                        }
                      }}
                      className="h-4 w-4 rounded accent-brand-primary"
                    />
                    {lang === 'bn' ? 'দাম আলোচনা সাপেক্ষে' : 'Price on request'}
                  </label>
                </div>
                {!priceOnRequest && (
                  <div>
                    <label htmlFor="sell-discount" className="block text-xs font-semibold text-ink-primary">
                      {lang === 'bn' ? 'ডিসকাউন্ট (ঐচ্ছিক)' : 'Discount (Optional)'}
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        id="sell-discount"
                        type="number"
                        min={0}
                        max={discountType === 'percent' ? 99 : undefined}
                        placeholder={discountType === 'percent' ? '15' : '200'}
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        className="min-h-[40px] w-full flex-1 rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                      />
                      <ScrollableSelect
                        ariaLabel="Discount type"
                        value={discountType}
                        onValueChange={(val) => setDiscountType(val as 'percent' | 'fixed')}
                        className="w-32 shrink-0"
                        buttonClassName="min-h-[40px] bg-background text-xs font-semibold"
                        options={[
                          { value: 'percent', label: lang === 'bn' ? '% শতাংশ' : '% Percent' },
                          { value: 'fixed', label: lang === 'bn' ? '৳ টাকা' : '৳ Fixed Taka' },
                        ]}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
              <input
                type="checkbox"
                checked={deliveryAvailable}
                onChange={(e) => setDeliveryAvailable(e.target.checked)}
                className="h-4 w-4 rounded accent-brand-primary"
              />
              {t.sell.deliveryAvailable}
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                <input
                  type="checkbox"
                  checked={hasWarranty}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasWarranty(checked);
                    if (!checked) setWarrantyDays('');
                  }}
                  className="h-4 w-4 rounded accent-brand-primary"
                />
                {lang === 'bn' ? 'ওয়ারেন্টি আছে' : 'Has Warranty'}
              </label>

              {hasWarranty && (
                <div className="flex items-center gap-1.5">
                  <input
                    id="sell-warranty-days"
                    type="number"
                    min={1}
                    max={3650}
                    required
                    placeholder="180"
                    value={warrantyDays}
                    onChange={(e) => setWarrantyDays(e.target.value)}
                    aria-label={lang === 'bn' ? 'ওয়ারেন্টি (দিন)' : 'Warranty (days)'}
                    className="min-h-[36px] w-24 rounded border border-border bg-background px-2.5 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <span className="text-xs font-medium text-ink-secondary">
                    {lang === 'bn' ? 'দিন' : 'days'}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Section 3: Product Images */}
          <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-sm font-bold text-ink-primary">{t.sell.step3}</h2>
              <span className="text-xs font-semibold text-ink-secondary">{images.length}/3</span>
            </div>

            {images.length > 0 && (
              <div className="space-y-2">
                {images.length > 1 && (
                  <p className="text-[11px] font-medium text-ink-secondary">
                    {lang === 'bn'
                      ? 'ছবি টেনে প্রদর্শনের ক্রম পরিবর্তন করুন'
                      : 'Drag images to reorder how they appear on the product page.'}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-2.5">
                  {images.map((img, i) => (
                    <div
                      key={`${img.url}-${i}`}
                      draggable
                      onDragStart={(e) => {
                        setDraggedImgIdx(i);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverImgIdx !== i) setDragOverImgIdx(i);
                      }}
                      onDragLeave={() => {
                        if (dragOverImgIdx === i) setDragOverImgIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (draggedImgIdx === null || draggedImgIdx === i) {
                          setDraggedImgIdx(null);
                          setDragOverImgIdx(null);
                          return;
                        }
                        setImages((prev) => {
                          const next = [...prev];
                          const [moved] = next.splice(draggedImgIdx, 1);
                          next.splice(i, 0, moved);
                          return next;
                        });
                        setDraggedImgIdx(null);
                        setDragOverImgIdx(null);
                      }}
                      onDragEnd={() => {
                        setDraggedImgIdx(null);
                        setDragOverImgIdx(null);
                      }}
                      className={`relative cursor-grab overflow-hidden rounded border bg-background p-1.5 transition-all active:cursor-grabbing ${
                        dragOverImgIdx === i && draggedImgIdx !== i
                          ? 'border-brand-primary ring-2 ring-brand-primary/30'
                          : draggedImgIdx === i
                          ? 'border-brand-primary opacity-50'
                          : 'border-border'
                      }`}
                    >
                      <span
                        title={lang === 'bn' ? 'ক্রম বদলাতে টানুন' : 'Drag to reorder'}
                        className="absolute left-2.5 top-2.5 z-10 rounded bg-black/55 p-0.5 text-white backdrop-blur-sm"
                      >
                        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <img
                        src={resolveAssetUrl(img.variants?.thumb || img.url)}
                        alt={`Upload ${i + 1}`}
                        draggable={false}
                        className="aspect-square w-full rounded object-cover"
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) =>
                              prev.map((item, idx) => ({ ...item, isMain: idx === i }))
                            )
                          }
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            img.isMain
                              ? 'bg-brand-primary text-white'
                              : 'bg-surface-warm text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          {img.isMain
                            ? lang === 'bn'
                              ? 'প্রধান'
                              : 'Main'
                            : lang === 'bn'
                            ? 'প্রধান করুন'
                            : 'Set Main'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const removed = images[i];
                            setImages((prev) => {
                              const next = prev.filter((_, idx) => idx !== i);
                              if (next.length > 0 && !next.some((item) => item.isMain)) {
                                next[0] = { ...next[0], isMain: true };
                              }
                              return next;
                            });
                            const deleteKey = removed?.key || removed?.url;
                            if (deleteKey) {
                              void fetch(`${API_BASE_URL}/uploads/public-images`, {
                                method: 'DELETE',
                                credentials: 'include',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ key: deleteKey }),
                              }).catch(() => undefined);
                            }
                          }}
                          aria-label="Remove image"
                          className="rounded p-1 text-danger hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {images.length < 3 && (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!uploading && e.dataTransfer.files?.length) {
                    void handleImageUpload(e.dataTransfer.files);
                  }
                }}
                className={`group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-[#ADB5BD] bg-background px-4 text-center transition-colors hover:border-brand-primary hover:bg-surface-warm/70 ${
                  images.length === 0 ? 'py-9' : 'py-5'
                }`}
              >
                {uploading ? (
                  <Loader2 className="h-8 w-8 animate-spin text-brand-primary" aria-hidden="true" />
                ) : (
                  <ImagePlus
                    className="h-8 w-8 text-brand-primary transition-transform group-hover:scale-105"
                    aria-hidden="true"
                  />
                )}
                <span className="text-xs font-bold text-ink-primary">
                  {uploading
                    ? t.sell.uploading
                    : lang === 'bn'
                    ? 'ছবি আপলোড করতে ক্লিক করুন'
                    : 'Click to upload image'}
                </span>
                <span className="text-[11px] text-ink-secondary">{t.sell.photoHint}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploading || images.length >= 3}
                  onChange={(e) => {
                    const files = e.target.files;
                    void handleImageUpload(files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={submitting || uploading || deviceLimitReached}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded bg-brand-primary px-6 text-sm font-bold text-white shadow hover:bg-brand-secondary disabled:opacity-50"
            >
              {submitting ? t.sell.submitting : t.sell.submitBtn}
            </button>
          </section>
        </div>
      </form>
    </motion.div>
  );
}

export default function PublicSellPage() {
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
