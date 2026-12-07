'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
import { API_BASE_URL, apiFetch, BD_DISTRICTS, resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { CategoryItem, ListingType, ProductCondition, ProductImageItem } from '@/types/marketplace';

interface FlatCategory extends CategoryItem {
  attributeSchema?: string[];
}

export default function PublicSellPage() {
  const { lang, t } = useLanguage();
  const categoriesQuery = useQuery({
    queryKey: ['categories', 'sell-page'],
    queryFn: () =>
      apiFetch<{ categories: FlatCategory[]; tree: FlatCategory[] }>('/categories').then((r) => r.data),
  });

  const [sellerName, setSellerName] = useState('');
  const [sellerMobile, setSellerMobile] = useState('');
  const [sellerWhatsapp, setSellerWhatsapp] = useState('');
  const [sellerEmail, setSellerEmail] = useState('');
  const [locationDistrict, setLocationDistrict] = useState('Dhaka');

  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [childCategoryId, setChildCategoryId] = useState('');
  const [condition, setCondition] = useState<ProductCondition>('good');
  const [listingType, setListingType] = useState<ListingType>('sell');
  const [priceType, setPriceType] = useState<'fixed' | 'starting' | 'on_request'>('fixed');
  const [price, setPrice] = useState('');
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
          locationDistrict,
          title,
          titleBn: titleBn || undefined,
          categoryId,
          subcategoryId: childCategoryId || subcategoryId || null,
          condition,
          listingType,
          priceType: listingType === 'donate' ? 'fixed' : priceType,
          price: parsedPrice,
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
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-ink-primary">
              <Tag className="h-6 w-6 text-brand-primary" aria-hidden="true" />
              {t.sell.heading}
            </h1>
            <p className="mt-1 text-xs text-ink-secondary sm:text-sm">{t.sell.subheading}</p>
          </div>
        </div>
      </div>

      {/* Auto-unlist after 2 months warning */}
      <div
        role="note"
        className="flex items-start gap-3 rounded border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div className="text-xs leading-relaxed">
          <p className="font-bold">{t.sell.expiryWarningTitle}</p>
          <p className="mt-0.5 text-amber-900">{t.sell.expiryWarningBody}</p>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Seller Contact Details (WhatsApp only, Messenger removed) */}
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
                placeholder="e.g. Tariqul Islam"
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
              <label htmlFor="sell-district" className="block text-xs font-semibold text-ink-primary">
                {t.sell.districtLabel}
              </label>
              <select
                id="sell-district"
                value={locationDistrict}
                onChange={(e) => setLocationDistrict(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              >
                {BD_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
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
        </section>

        {/* Section 2: Aligned Product Details */}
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
                placeholder="e.g. Samsung Galaxy A54 5G (8/128GB)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sell-title-bn" className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'বাংলা নাম (ঐচ্ছিক)' : 'Bangla Title (Optional)'}
              </label>
              <input
                id="sell-title-bn"
                type="text"
                placeholder="যেমন: জামদানি শাড়ি"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sell-cat" className="block text-xs font-semibold text-ink-primary">
                {t.sell.category}
              </label>
              <select
                id="sell-cat"
                required
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                  setChildCategoryId('');
                }}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="">{t.sell.selectCategory}</option>
                {topCats.map((c) => (
                  <option key={c._id} value={c._id}>
                    {lang === 'bn' && c.nameBn ? c.nameBn : c.name}
                  </option>
                ))}
              </select>
            </div>

            {subcategories.length > 0 && (
              <div>
                <label htmlFor="sell-subcat" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.subcategory}
                </label>
                <select
                  id="sell-subcat"
                  value={subcategoryId}
                  onChange={(e) => {
                    setSubcategoryId(e.target.value);
                    setChildCategoryId('');
                  }}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                >
                  <option value="">All in {selectedCat?.name}</option>
                  {subcategories.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      {lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {childCategories.length > 0 && (
              <div>
                <label htmlFor="sell-childcat" className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'চাইল্ড ক্যাটাগরি (ঐচ্ছিক)' : 'Child Category (Optional)'}
                </label>
                <select
                  id="sell-childcat"
                  value={childCategoryId}
                  onChange={(e) => setChildCategoryId(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                >
                  <option value="">{lang === 'bn' ? 'সবগুলো' : 'All'}</option>
                  {childCategories.map((child) => (
                    <option key={child._id} value={child._id}>
                      {lang === 'bn' && child.nameBn ? child.nameBn : child.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="sell-condition" className="block text-xs font-semibold text-ink-primary">
                {t.sell.condition}
              </label>
              <select
                id="sell-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ProductCondition)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="new">Brand New</option>
                <option value="like_new">Used – Like New</option>
                <option value="good">Used – Good</option>
                <option value="fair">Used – Fair</option>
                <option value="used">Used</option>
              </select>
            </div>

            <div>
              <label htmlFor="sell-type" className="block text-xs font-semibold text-ink-primary">
                {t.sell.listingType}
              </label>
              <select
                id="sell-type"
                value={listingType}
                onChange={(e) => {
                  const val = e.target.value as ListingType;
                  setListingType(val);
                  if (val === 'donate') {
                    setPriceType('fixed');
                    setPrice('0');
                  }
                }}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="sell">Sell Product</option>
                <option value="deal">Great Deal / Discounted</option>
                <option value="donate">Give for Free (Donate)</option>
              </select>
            </div>

            {listingType !== 'donate' && (
              <>
                <div>
                  <label htmlFor="sell-pricetype" className="block text-xs font-semibold text-ink-primary">
                    {t.sell.pricingOption}
                  </label>
                  <select
                    id="sell-pricetype"
                    value={priceType}
                    onChange={(e) => setPriceType(e.target.value as 'fixed' | 'starting' | 'on_request')}
                    className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                  >
                    <option value="fixed">Fixed Price (৳)</option>
                    <option value="starting">Starting Price (From ৳)</option>
                    <option value="on_request">Negotiable / Price on Request</option>
                  </select>
                </div>

                {priceType !== 'on_request' && (
                  <div>
                    <label htmlFor="sell-price" className="block text-xs font-semibold text-ink-primary">
                      {t.sell.priceBdt}
                    </label>
                    <input
                      id="sell-price"
                      type="number"
                      min={0}
                      required
                      placeholder="e.g. 4500"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label htmlFor="sell-avail" className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'স্টক অবস্থা' : 'Availability'}
              </label>
              <select
                id="sell-avail"
                value={availability}
                onChange={(e) => setAvailability(e.target.value as 'in_stock' | 'made_to_order')}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="in_stock">In Stock</option>
                <option value="made_to_order">Made to Order</option>
              </select>
            </div>

            <div>
              <label htmlFor="sell-qty" className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'পরিমাণ (ঐচ্ছিক)' : 'Quantity / Stock (Optional)'}
              </label>
              <input
                id="sell-qty"
                type="number"
                min={1}
                value={inventoryQuantity}
                onChange={(e) => setInventoryQuantity(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="sell-short" className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Short Summary (Optional)'}
              </label>
              <input
                id="sell-short"
                type="text"
                maxLength={400}
                placeholder="One-line highlight of the product..."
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
                rows={4}
                required
                minLength={10}
                placeholder="Describe condition, brand, features, usage history, and meetup/delivery details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded border border-border bg-background p-3 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            {/* Specifications */}
            <div className="space-y-2.5 sm:col-span-2 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ink-primary">
                  {lang === 'bn' ? 'পণ্যের বৈশিষ্ট্য (ঐচ্ছিক)' : 'Specifications (Optional)'}
                </span>
                <button
                  type="button"
                  onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Attribute
                </button>
              </div>
              {specs.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Attribute (e.g. Brand, Material)"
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
                    placeholder="Value (e.g. Samsung, Cotton)"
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

            <div className="sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-primary"
                />
                {t.sell.deliveryAvailable}
              </label>
            </div>
          </div>
        </section>

        {/* Section 3: Product Images */}
        <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="text-base font-bold text-ink-primary">{t.sell.step3}</h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-brand-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-secondary">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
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
            <p className="rounded border border-dashed border-border bg-background p-8 text-center text-xs text-ink-secondary">
              {t.sell.photoHint}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3">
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
                    className="absolute right-1.5 top-1.5 rounded bg-black/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || uploading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded bg-brand-primary px-8 text-sm font-bold text-white shadow hover:bg-brand-secondary disabled:opacity-50"
          >
            {submitting ? t.sell.submitting : t.sell.submitBtn}
          </button>
        </div>
      </form>
    </div>
  );
}
