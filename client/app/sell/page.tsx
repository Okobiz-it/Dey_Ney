'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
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
import { CategoryItem, ListingType, ProductCondition, ProductImageItem } from '@/types/marketplace';

interface FlatCategory extends CategoryItem {
  attributeSchema?: string[];
}

function PublicSellContent() {
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();
  const initialListingParam = searchParams.get('listingType');
  const defaultType: ListingType =
    initialListingParam === 'donate' || initialListingParam === 'deal' || initialListingParam === 'sell'
      ? initialListingParam
      : 'sell';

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
  const [listingType, setListingType] = useState<ListingType>(defaultType);
  const [priceType, setPriceType] = useState<'fixed' | 'starting' | 'on_request'>('fixed');
  const [price, setPrice] = useState(defaultType === 'donate' ? '0' : '');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('');

  useEffect(() => {
    const paramType = searchParams.get('listingType');
    if (paramType === 'donate') {
      setListingType('donate');
      setPriceType('fixed');
      setPrice('0');
      setDiscountValue('');
    } else if (paramType === 'deal' || paramType === 'sell') {
      setListingType(paramType);
    }
  }, [searchParams]);
  const [availability, setAvailability] = useState<'in_stock' | 'made_to_order'>('in_stock');
  const [inventoryQuantity, setInventoryQuantity] = useState('1');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>([{ key: '', value: '' }]);
  const [images, setImages] = useState<ProductImageItem[]>([]);

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);

  const allCats = categoriesQuery.data?.categories || [];
  const topCats = allCats.filter((c) => !c.parentId);
  const subcategories = allCats.filter((c) => String(c.parentId) === String(categoryId));
  const childCategories = allCats.filter((c) => String(c.parentId) === String(subcategoryId));

  const selectedCat = topCats.find((c) => c._id === categoryId);

  useEffect(() => {
    if (!categoryId) return;
    const cat = allCats.find((c) => c._id === categoryId);
    if (cat?.attributeSchema?.length && specs.length === 1 && !specs[0].key) {
      setSpecs(cat.attributeSchema.map((k) => ({ key: k, value: '' })));
    }
  }, [categoryId, allCats, specs]);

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

    if (images.length === 0) {
      setErrorMsg('Please upload at least one product photo.');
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
      const parsedPrice =
        listingType === 'donate'
          ? 0
          : priceType === 'on_request'
          ? null
          : Number(price);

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
          subcategoryId: childCategoryId || subcategoryId || null,
          condition,
          listingType,
          priceType: listingType === 'donate' ? 'fixed' : priceType,
          price: parsedPrice,
          discountType: listingType === 'donate' || priceType === 'on_request' ? 'percent' : discountType,
          discountValue:
            listingType === 'donate' || priceType === 'on_request' || !discountValue
              ? 0
              : Math.max(0, Number(discountValue)),
          discountPercent:
            listingType === 'donate' || priceType === 'on_request' || !discountValue
              ? 0
              : discountType === 'percent'
              ? Math.min(99, Math.max(0, Number(discountValue)))
              : parsedPrice && parsedPrice > 0
              ? Math.min(99, Math.round((Math.max(0, Number(discountValue)) / parsedPrice) * 100))
              : 0,
          availability,
          inventoryQuantity: inventoryQuantity !== '' ? Number(inventoryQuantity) : 1,
          shortDescription: shortDescription || undefined,
          description,
          specifications: specRecord,
          deliveryAvailable,
          images,
        }),
      });
      setSubmittedTitle(title);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedTitle) {
    return (
      <div className="mx-auto max-w-2xl rounded border border-border bg-surface p-8 text-center shadow-sm">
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
              setPrice('');
              setSpecs([{ key: '', value: '' }]);
              setImages([]);
            }}
            className="inline-flex min-h-[40px] items-center rounded border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
          >
            {t.sell.postAnotherBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      {/* Header + 2-Month Auto-Unlist Warning */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded border border-border bg-surface p-5 shadow-sm lg:col-span-7">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink-primary">
            <Tag className="h-6 w-6 text-brand-primary" aria-hidden="true" />
            {t.sell.heading}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary sm:text-sm">{t.sell.subheading}</p>
        </div>

        <div
          role="note"
          className="flex items-start gap-3 rounded border border-amber-300 bg-amber-50 p-5 text-amber-950 shadow-sm lg:col-span-5"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold">{t.sell.expiryWarningTitle}</p>
            <p className="mt-0.5 text-amber-900">{t.sell.expiryWarningBody}</p>
          </div>
        </div>
      </div>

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

              {subcategories.length > 0 && (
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
                    ]}
                  />
                </div>
              )}

              {childCategories.length > 0 && (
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
                  const nextVal = val as ListingType;
                  setListingType(nextVal);
                  if (nextVal === 'donate') {
                    setPriceType('fixed');
                    setPrice('0');
                  }
                }}
                className="mt-1"
                buttonClassName="min-h-[40px] bg-background text-sm"
                options={[
                  { value: 'sell', label: t.sell.sellOpt },
                  { value: 'deal', label: t.sell.dealOpt },
                  { value: 'donate', label: t.sell.donateOpt },
                ]}
              />
            </div>

            {listingType !== 'donate' && (
              <>
                <div>
                  <label htmlFor="sell-pricetype" className="block text-xs font-semibold text-ink-primary">
                    {t.sell.pricingOption}
                  </label>
                  <ScrollableSelect
                    id="sell-pricetype"
                    value={priceType}
                    onValueChange={(val) =>
                      setPriceType(val as 'fixed' | 'starting' | 'on_request')
                    }
                    className="mt-1"
                    buttonClassName="min-h-[40px] bg-background text-sm"
                    options={[
                      { value: 'fixed', label: t.sell.fixedOpt },
                      { value: 'starting', label: t.sell.startingOpt },
                      { value: 'on_request', label: t.sell.onRequestOpt },
                    ]}
                  />
                </div>

                {priceType !== 'on_request' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="sell-price" className="block text-xs font-semibold text-ink-primary">
                        {t.sell.priceBdt}
                      </label>
                      <input
                        id="sell-price"
                        type="number"
                        min={0}
                        required
                        placeholder="4500"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                      />
                    </div>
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
                  </div>
                )}
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sell-avail" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.availabilityLabel}
                </label>
                <ScrollableSelect
                  id="sell-avail"
                  value={availability}
                  onValueChange={(val) =>
                    setAvailability(val as 'in_stock' | 'made_to_order')
                  }
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-background px-2.5 text-sm"
                  options={[
                    { value: 'in_stock', label: t.sell.inStockOpt },
                    { value: 'made_to_order', label: t.sell.madeToOrderOpt },
                  ]}
                />
              </div>

              <div>
                <label htmlFor="sell-qty" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.quantityLabel}
                </label>
                <input
                  id="sell-qty"
                  type="number"
                  min={1}
                  value={inventoryQuantity}
                  onChange={(e) => setInventoryQuantity(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-2.5 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
              <input
                type="checkbox"
                checked={deliveryAvailable}
                onChange={(e) => setDeliveryAvailable(e.target.checked)}
                className="h-4 w-4 rounded accent-brand-primary"
              />
              {t.sell.deliveryAvailable}
            </label>
          </section>

          {/* Section 3: Product Images */}
          <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-sm font-bold text-ink-primary">{t.sell.step3}</h2>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-brand-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-secondary">
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{uploading ? t.sell.uploading : t.sell.addPhotos}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploading || images.length >= 3}
                  onChange={(e) => void handleImageUpload(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>

            {images.length === 0 ? (
              <p className="rounded border border-dashed border-border bg-background p-6 text-center text-xs text-ink-secondary">
                {t.sell.photoHint}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {images.map((img, i) => (
                  <div
                    key={`${img.url}-${i}`}
                    className="group relative aspect-square overflow-hidden rounded border border-border bg-surface-warm"
                  >
                    <img
                      src={resolveAssetUrl(img.variants?.thumb || img.url)}
                      alt={`Upload ${i + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                      aria-label="Remove image"
                      className="absolute right-1 top-1 rounded bg-black/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded bg-brand-primary px-6 text-sm font-bold text-white shadow hover:bg-brand-secondary disabled:opacity-50"
            >
              {submitting ? t.sell.submitting : t.sell.submitBtn}
            </button>
          </section>
        </div>
      </form>
    </div>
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
