'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  DollarSign,
  ExternalLink,
  EyeOff,
  FileText,
  GripVertical,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  Save,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { apiFetch, BD_DIVISIONS, BD_DIVISION_NAMES, resolveAssetUrl } from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { FlatCategory } from '@/components/sell/sellHelpers';
import { ProductCondition, ProductImageItem } from '@/types/marketplace';

export interface ManagedProduct {
  _id: string;
  productCode: string;
  title: string;
  titleBn?: string;
  slug: string;
  shortDescription?: string;
  description: string;
  categoryId?: { _id: string; name: string; nameBn?: string; slug: string } | string;
  subcategoryId?: { _id: string; name: string; nameBn?: string; slug: string } | string | null;
  condition: ProductCondition;
  listingType: 'sell' | 'deal' | 'donate';
  priceType: 'fixed' | 'starting' | 'on_request';
  price?: number | null;
  discountType?: 'percent' | 'fixed';
  discountValue?: number | null;
  discountPercent?: number | null;
  deliveryAvailable?: boolean;
  hasWarranty?: boolean;
  warrantyDays?: number | null;
  locationDivision?: string;
  locationDistrict?: string;
  streetAddress?: string;
  specifications?: Record<string, string>;
  images: ProductImageItem[];
  status: 'draft' | 'pending_review' | 'approved' | 'rejected' | 'archived' | 'suspended';
  hasPendingRevision?: boolean;
  rejectionReason?: string;
  expiresAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

function statusMeta(status: ManagedProduct['status'], lang: 'bn' | 'en') {
  switch (status) {
    case 'approved':
      return {
        label: lang === 'bn' ? 'প্রকাশিত (লাইভ)' : 'Approved',
        cls: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      };
    case 'pending_review':
      return {
        label: lang === 'bn' ? 'অ্যাডমিন অনুমোদনের অপেক্ষায়' : 'Pending Review',
        cls: 'border-amber-300 bg-amber-50 text-amber-900',
      };
    case 'rejected':
      return {
        label: lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected',
        cls: 'border-rose-300 bg-rose-50 text-rose-800',
      };
    case 'archived':
    case 'suspended':
      return {
        label: lang === 'bn' ? 'আনলিস্ট করা হয়েছে' : 'Unlisted',
        cls: 'border-border bg-surface-warm text-ink-secondary',
      };
    default:
      return {
        label: lang === 'bn' ? 'খসড়া' : 'Draft',
        cls: 'border-border bg-surface-warm text-ink-secondary',
      };
  }
}

export function ManageProductEditForm({
  product,
  password,
  onSaved,
  onBack,
  onRequestUnlist,
  onRequestDelete,
  actionLoading,
  onError,
}: {
  product: ManagedProduct;
  password: string;
  onSaved: (updated: ManagedProduct, msg: string) => void;
  onBack: () => void;
  onRequestUnlist: () => void;
  onRequestDelete: () => void;
  actionLoading: 'unlist' | 'delete' | null;
  onError: (msg: string) => void;
}) {
  const { lang } = useLanguage();
  const categoriesQuery = useQuery({
    queryKey: ['categories', 'manage-edit'],
    queryFn: () =>
      apiFetch<{ categories: FlatCategory[] }>('/categories').then((r) => r.data.categories),
  });

  const allCats = categoriesQuery.data || [];
  const topCats = allCats.filter((c) => !c.parentId);

  const initialCatId =
    typeof product.categoryId === 'object' ? product.categoryId?._id || '' : product.categoryId || '';
  const initialSubRef =
    typeof product.subcategoryId === 'object'
      ? product.subcategoryId?._id || ''
      : product.subcategoryId || '';

  const [title, setTitle] = useState(product.title || '');
  const [titleBn, setTitleBn] = useState(product.titleBn || '');
  const [categoryId, setCategoryId] = useState(initialCatId);
  const [subcategoryId, setSubcategoryId] = useState(initialSubRef);
  const [childCategoryId, setChildCategoryId] = useState('');
  const [condition, setCondition] = useState<ProductCondition>(product.condition || 'good');
  const [listingType, setListingType] = useState<'sell' | 'donate'>(
    product.listingType === 'donate' ? 'donate' : 'sell'
  );
  const [priceOnRequest, setPriceOnRequest] = useState(product.priceType === 'on_request');
  const [price, setPrice] = useState(
    product.price === null || product.price === undefined ? '' : String(product.price)
  );
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>(
    product.discountType === 'fixed' ? 'fixed' : 'percent'
  );
  const [discountValue, setDiscountValue] = useState(
    product.discountValue ? String(product.discountValue) : ''
  );
  const [shortDescription, setShortDescription] = useState(product.shortDescription || '');
  const [description, setDescription] = useState(product.description || '');
  const [deliveryAvailable, setDeliveryAvailable] = useState(product.deliveryAvailable ?? true);
  const [hasWarranty, setHasWarranty] = useState(Boolean(product.hasWarranty));
  const [warrantyDays, setWarrantyDays] = useState(
    product.warrantyDays ? String(product.warrantyDays) : ''
  );
  const [locationDivision, setLocationDivision] = useState(product.locationDivision || 'Dhaka');
  const [locationDistrict, setLocationDistrict] = useState(product.locationDistrict || 'Dhaka');
  const [streetAddress, setStreetAddress] = useState(product.streetAddress || '');
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>(() => {
    const entries = Object.entries(product.specifications || {});
    return entries.length > 0 ? entries.map(([key, value]) => ({ key, value })) : [{ key: '', value: '' }];
  });
  const [images, setImages] = useState<ProductImageItem[]>(product.images || []);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const subCats = allCats.filter((c) => String(c.parentId) === String(categoryId));
  const childCats = allCats.filter((c) => String(c.parentId) === String(subcategoryId));

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        title: product.title || '',
        titleBn: product.titleBn || '',
        categoryId: initialCatId,
        subcategoryId: initialSubRef,
        childCategoryId: '',
        condition: product.condition || 'good',
        listingType: product.listingType === 'donate' ? 'donate' : 'sell',
        priceOnRequest: product.priceType === 'on_request',
        price: product.price === null || product.price === undefined ? '' : String(product.price),
        discountType: product.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: product.discountValue ? String(product.discountValue) : '',
        shortDescription: product.shortDescription || '',
        description: product.description || '',
        deliveryAvailable: product.deliveryAvailable ?? true,
        hasWarranty: Boolean(product.hasWarranty),
        warrantyDays: product.warrantyDays ? String(product.warrantyDays) : '',
        locationDivision: product.locationDivision || 'Dhaka',
        locationDistrict: product.locationDistrict || 'Dhaka',
        streetAddress: product.streetAddress || '',
        specs: (() => {
          const e = Object.entries(product.specifications || {});
          return e.length > 0 ? e.map(([key, value]) => ({ key, value })) : [{ key: '', value: '' }];
        })(),
        images: (product.images || []).map((i) => ({ url: i.url, isMain: i.isMain })),
      }),
    [product, initialCatId, initialSubRef]
  );

  const currentSnapshot = JSON.stringify({
    title,
    titleBn,
    categoryId,
    subcategoryId,
    childCategoryId,
    condition,
    listingType,
    priceOnRequest,
    price,
    discountType,
    discountValue,
    shortDescription,
    description,
    deliveryAvailable,
    hasWarranty,
    warrantyDays,
    locationDivision,
    locationDistrict,
    streetAddress,
    specs,
    images: images.map((i) => ({ url: i.url, isMain: i.isMain })),
  });

  const isDirty = currentSnapshot !== initialSnapshot;
  const badge = statusMeta(product.status, lang);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const formData = new FormData();
      const remaining = Math.max(1, 3 - images.length);
      Array.from(files)
        .slice(0, remaining)
        .forEach((f) => formData.append('images', f));
      const res = await apiFetch<
        { key?: string; url: string; variants?: { thumb?: string; medium?: string } }[]
      >('/uploads/public-images', { method: 'POST', body: formData });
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
      onError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const reorderImages = (from: number, to: number) => {
    if (from === to) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next.map((img, i) => ({ ...img, isMain: i === 0 }));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (images.length === 0) {
      onError(lang === 'bn' ? 'অন্তত একটি ছবি থাকতে হবে।' : 'At least one product photo is required.');
      return;
    }
    if (hasWarranty && (!warrantyDays || Number(warrantyDays) < 1)) {
      onError(lang === 'bn' ? 'ওয়ারেন্টির দিন সংখ্যা লিখুন।' : 'Please enter the number of warranty days.');
      return;
    }

    const specRecord: Record<string, string> = {};
    for (const row of specs) {
      if (row.key.trim() && row.value.trim()) {
        specRecord[row.key.trim()] = row.value.trim();
      }
    }

    setSaving(true);
    try {
      const parsedPrice = listingType === 'donate' || priceOnRequest ? 0 : Number(price);
      const effectiveListingType =
        listingType === 'donate' || (!priceOnRequest && parsedPrice === 0) ? 'donate' : 'sell';

      const res = await apiFetch<ManagedProduct>(
        `/products/manage/${encodeURIComponent(product.productCode)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            password,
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
            priceType:
              effectiveListingType === 'donate' ? 'fixed' : priceOnRequest ? 'on_request' : 'fixed',
            price: effectiveListingType === 'donate' ? 0 : priceOnRequest ? null : parsedPrice,
            discountType: effectiveListingType === 'donate' ? 'percent' : discountType,
            discountValue:
              effectiveListingType === 'donate' || priceOnRequest || !discountValue
                ? 0
                : Math.max(0, Number(discountValue)),
            shortDescription: shortDescription || undefined,
            description,
            deliveryAvailable,
            hasWarranty,
            warrantyDays: hasWarranty ? Math.max(1, Math.round(Number(warrantyDays))) : null,
            locationDivision,
            locationDistrict,
            streetAddress: streetAddress || undefined,
            specifications: specRecord,
            images: images.map((img, i) => ({ ...img, isMain: i === 0 })),
          }),
        }
      );
      onSaved(res.data, res.message);
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Top Edit Header with Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'bn' ? 'পেছনে যান' : 'Back'}
            </button>
            <span className="text-border">&middot;</span>
            <span className="rounded border border-border bg-surface-warm px-2 py-0.5 font-mono text-[11px] font-bold text-ink-primary">
              {product.productCode}
            </span>
            <span className={`rounded border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
              {badge.label}
            </span>
            {product.status === 'approved' && product.hasPendingRevision && (
              <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                {lang === 'bn' ? 'পরিবর্তন অনুমোদনের অপেক্ষায়' : 'Edit Pending Approval'}
              </span>
            )}
          </div>
          <h1 className="truncate text-lg font-extrabold text-ink-primary sm:text-xl">
            {lang === 'bn' ? 'সম্পাদনা: ' : 'Edit: '}
            {lang === 'bn' && product.titleBn ? product.titleBn : product.title}
          </h1>
          {product.rejectionReason && product.status === 'rejected' && (
            <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs text-rose-800">
              {lang === 'bn' ? 'কারণ: ' : 'Reason: '}
              {product.rejectionReason}
            </p>
          )}
        </div>

        {product.status === 'approved' && product.slug && (
          <Link
            href={`/products/${product.slug}`}
            target="_blank"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded border border-border bg-input px-3.5 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'bn' ? 'লাইভ পণ্য দেখুন' : 'View Full Details'}
          </Link>
        )}
      </div>

      {/* Main 8/4 Responsive Grid */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Basic Product Information */}
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
              <FileText className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              {lang === 'bn' ? 'পণ্যের মৌলিক তথ্য' : 'Basic Product Information'}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'পণ্যের নাম *' : 'Product Title *'}
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'বাংলা নাম (ঐচ্ছিক)' : 'Bangla Title (Optional)'}
                </label>
                <input
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Short Summary (Optional)'}
              </label>
              <input
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'বিস্তারিত বিবরণ * (কমপক্ষে ১০ অক্ষর)' : 'Detailed Description * (min 10 chars)'}
              </label>
              <textarea
                required
                minLength={10}
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded border border-border bg-input p-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
              />
            </div>
          </section>

          {/* Category & Regional Placement */}
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
              <Layers className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              {lang === 'bn' ? 'ক্যাটাগরি ও অবস্থান' : 'Category & Regional Placement'}
            </h2>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'ক্যাটাগরি *' : 'Category *'}
                </label>
                <ScrollableSelect
                  value={categoryId}
                  onValueChange={(v) => {
                    setCategoryId(v);
                    setSubcategoryId('');
                    setChildCategoryId('');
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={topCats.map((c) => ({
                    value: c._id,
                    label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                  }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'সাব-ক্যাটাগরি' : 'Subcategory'}
                </label>
                <ScrollableSelect
                  value={subcategoryId}
                  onValueChange={(v) => {
                    setSubcategoryId(v);
                    setChildCategoryId('');
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={[
                    { value: '', label: lang === 'bn' ? 'কোনোটি নয়' : 'None' },
                    ...subCats.map((c) => ({
                      value: c._id,
                      label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                    })),
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'চাইল্ড ক্যাটাগরি' : 'Child Category'}
                </label>
                <ScrollableSelect
                  value={childCategoryId}
                  onValueChange={setChildCategoryId}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={[
                    { value: '', label: lang === 'bn' ? 'কোনোটি নয়' : 'None' },
                    ...childCats.map((c) => ({
                      value: c._id,
                      label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                    })),
                  ]}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'বিভাগ *' : 'Division *'}
                </label>
                <ScrollableSelect
                  value={locationDivision}
                  onValueChange={(nextDiv) => {
                    setLocationDivision(nextDiv);
                    setLocationDistrict((BD_DIVISIONS[nextDiv] || ['Dhaka'])[0]);
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={BD_DIVISION_NAMES.map((div) => ({
                    value: div,
                    label: localizeDivision(div, lang),
                  }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'জেলা *' : 'District *'}
                </label>
                <ScrollableSelect
                  value={locationDistrict}
                  onValueChange={setLocationDistrict}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={(BD_DIVISIONS[locationDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                    value: d,
                    label: localizeDistrict(d, lang),
                  }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'ঠিকানা' : 'Street Address'}
                </label>
                <input
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder={lang === 'bn' ? 'বাড়ি, রোড, এলাকা' : 'House, Road, Area'}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'পণ্যের অবস্থা' : 'Product Condition'}
                </label>
                <ScrollableSelect
                  value={condition}
                  onValueChange={(v) => setCondition(v as ProductCondition)}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={[
                    { value: 'new', label: lang === 'bn' ? 'একদম নতুন' : 'Brand New' },
                    { value: 'like_new', label: lang === 'bn' ? 'নতুনের মতো' : 'Like New' },
                    { value: 'good', label: lang === 'bn' ? 'ভালো' : 'Used — Good' },
                    { value: 'fair', label: lang === 'bn' ? 'মোটামুটি' : 'Used — Fair' },
                    { value: 'used', label: lang === 'bn' ? 'ব্যবহৃত' : 'Used' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'লিস্টিং টাইপ' : 'Listing Type'}
                </label>
                <ScrollableSelect
                  value={listingType}
                  onValueChange={(v) => {
                    const next = v as 'sell' | 'donate';
                    setListingType(next);
                    if (next === 'donate') {
                      setPrice('0');
                      setPriceOnRequest(false);
                      setDiscountValue('');
                    }
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={[
                    { value: 'sell', label: lang === 'bn' ? 'পণ্য বিক্রি' : 'Sell Product' },
                    { value: 'donate', label: lang === 'bn' ? 'বিনামূল্যে দিন' : 'Give for Free (Donate)' },
                  ]}
                />
              </div>
            </div>
          </section>

          {/* Specifications & Attributes */}
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                <Tag className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                {lang === 'bn' ? 'পণ্যের বৈশিষ্ট্য' : 'Specifications & Attributes'}
              </h2>
              <button
                type="button"
                onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
                className="inline-flex min-h-[32px] items-center gap-1 rounded border border-border bg-input px-3 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'bn' ? 'বৈশিষ্ট্য যোগ' : 'Add Attribute'}
              </button>
            </div>

            <div className="space-y-2.5">
              {specs.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <input
                    value={row.key}
                    placeholder={lang === 'bn' ? 'যেমন: উপাদান' : 'e.g. Material'}
                    onChange={(e) =>
                      setSpecs((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                      )
                    }
                    className="col-span-5 min-h-[38px] rounded border border-border bg-input px-3 text-xs text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                  />
                  <input
                    value={row.value}
                    placeholder={lang === 'bn' ? 'যেমন: ১০০% সুতি' : 'e.g. 100% Cotton'}
                    onChange={(e) =>
                      setSpecs((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    className="col-span-6 min-h-[38px] rounded border border-border bg-input px-3 text-xs text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Remove attribute"
                    onClick={() =>
                      setSpecs((prev) =>
                        prev.length === 1 ? [{ key: '', value: '' }] : prev.filter((_, i) => i !== idx)
                      )
                    }
                    className="col-span-1 flex min-h-[38px] items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (4 cols) */}
        <div className="space-y-5 lg:col-span-4">
          {/* Pricing */}
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
              <DollarSign className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              {lang === 'bn' ? 'মূল্য ও ছাড়' : 'Pricing & Discount'}
            </h2>

            {listingType === 'donate' ? (
              <p className="rounded border border-border bg-surface-warm p-3 text-xs font-semibold text-ink-primary">
                {lang === 'bn'
                  ? 'এই পণ্যটি বিনামূল্যে (Donate) হিসেবে তালিকাভুক্ত হবে।'
                  : 'This item is listed as Give for Free (Donate).'}
              </p>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-ink-primary">
                    {lang === 'bn' ? 'দাম (BDT ৳)' : 'Price (BDT ৳)'}
                  </label>
                  <input
                    type={priceOnRequest ? 'text' : 'number'}
                    min={0}
                    disabled={priceOnRequest}
                    required={!priceOnRequest}
                    value={
                      priceOnRequest
                        ? lang === 'bn'
                          ? 'আলোচনা সাপেক্ষে'
                          : 'Price on request'
                        : price
                    }
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary disabled:opacity-60 focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                  />
                  <label className="mt-2 flex items-center gap-2 text-xs font-medium text-ink-secondary">
                    <input
                      type="checkbox"
                      checked={priceOnRequest}
                      onChange={(e) => setPriceOnRequest(e.target.checked)}
                    />
                    {lang === 'bn' ? 'আলোচনা সাপেক্ষে' : 'Price on request'}
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-primary">
                    {lang === 'bn' ? 'ছাড় (ঐচ্ছিক)' : 'Discount (Optional)'}
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="number"
                      min={0}
                      disabled={priceOnRequest}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary disabled:opacity-60 focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                    />
                    <ScrollableSelect
                      value={discountType}
                      onValueChange={(v) => setDiscountType(v as 'percent' | 'fixed')}
                      buttonClassName="min-h-[40px] w-28 bg-input text-xs font-semibold"
                      options={[
                        { value: 'percent', label: lang === 'bn' ? '% শতাংশ' : '% Percent' },
                        { value: 'fixed', label: lang === 'bn' ? '৳ টাকা' : '৳ Fixed' },
                      ]}
                    />
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Product Images */}
          <section className="space-y-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">
                  {lang === 'bn' ? 'পণ্যের ছবি' : 'Product Images'}
                </h2>
                <p className="text-[11px] text-ink-secondary">
                  {lang === 'bn'
                    ? 'JPEG, PNG বা WebP (সর্বোচ্চ ৩টি)'
                    : 'JPEG, PNG, or WebP up to 5MB (max 3)'}
                </p>
              </div>
              <span className="rounded border border-border bg-surface-warm px-2 py-0.5 text-[11px] font-bold text-ink-primary">
                {images.length}/3
              </span>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {images.map((img, idx) => (
                  <div
                    key={img.url + idx}
                    draggable
                    onDragStart={() => setDraggedIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedIdx !== null) reorderImages(draggedIdx, idx);
                      setDraggedIdx(null);
                    }}
                    className="group relative cursor-grab overflow-hidden rounded border border-border bg-input p-1 active:cursor-grabbing"
                  >
                    <img
                      src={resolveAssetUrl(img.url)}
                      alt=""
                      className="aspect-[4/3] w-full rounded object-cover"
                    />
                    <GripVertical className="absolute left-1.5 top-1.5 h-3.5 w-3.5 rounded bg-black/55 p-0.5 text-white" />
                    <div className="mt-1 flex items-center justify-between px-0.5">
                      {idx === 0 ? (
                        <span className="rounded bg-brand-primary px-1.5 py-0.5 text-[9px] font-bold text-white">
                          {lang === 'bn' ? 'প্রধান' : 'Main'}
                        </span>
                      ) : (
                        <span className="text-[9px] font-medium text-ink-secondary">#{idx + 1}</span>
                      )}
                      <button
                        type="button"
                        aria-label="Remove image"
                        onClick={() =>
                          setImages((prev) =>
                            prev.filter((_, i) => i !== idx).map((im, i) => ({ ...im, isMain: i === 0 }))
                          )
                        }
                        className="rounded p-0.5 text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {images.length < 3 && (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded border-2 border-dashed border-[#989a9e] bg-input px-4 py-6 text-center transition-colors hover:border-brand-primary hover:bg-surface-warm/70">
                {uploading ? (
                  <Loader2 className="h-6 w-6 animate-spin text-brand-primary" aria-hidden="true" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-brand-primary" aria-hidden="true" />
                )}
                <span className="text-xs font-bold text-ink-primary">
                  {uploading
                    ? lang === 'bn'
                      ? 'আপলোড হচ্ছে...'
                      : 'Uploading...'
                    : lang === 'bn'
                    ? 'ছবি আপলোড করতে ক্লিক করুন'
                    : 'Click to upload Image'}
                </span>
                <span className="text-[11px] text-ink-secondary">
                  {lang === 'bn'
                    ? `আরও ${3 - images.length}টি ছবি যোগ করা যাবে`
                    : `Drag & drop or click to browse (${3 - images.length} remaining)`}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => {
                    void handleUpload(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </section>

          {/* Delivery & Actions */}
          <section className="space-y-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
            <h2 className="flex items-center gap-2 border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
              <Truck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              {lang === 'bn' ? 'ডেলিভারি ও অ্যাকশন' : 'Delivery & Actions'}
            </h2>

            <label className="flex cursor-pointer items-center gap-2.5 rounded border border-border bg-input px-3 py-2.5 text-xs font-semibold text-ink-primary">
              <input
                type="checkbox"
                checked={deliveryAvailable}
                onChange={(e) => setDeliveryAvailable(e.target.checked)}
              />
              {lang === 'bn' ? 'কুরিয়ার / ডেলিভারি সুবিধা আছে' : 'Courier / Delivery Eligible'}
            </label>

            <div className="space-y-2 rounded border border-border bg-input px-3 py-2.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink-primary">
                <input
                  type="checkbox"
                  checked={hasWarranty}
                  onChange={(e) => setHasWarranty(e.target.checked)}
                />
                {lang === 'bn' ? 'ওয়ারেন্টি আছে' : 'Has Warranty'}
              </label>
              {hasWarranty && (
                <input
                  type="number"
                  min={1}
                  placeholder={lang === 'bn' ? 'ওয়ারেন্টির দিন সংখ্যা' : 'Warranty days'}
                  value={warrantyDays}
                  onChange={(e) => setWarrantyDays(e.target.value)}
                  className="min-h-[36px] w-full rounded border border-border bg-surface px-3 text-xs text-ink-primary focus:border-brand-primary focus:outline-none"
                />
              )}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="submit"
                disabled={saving || uploading || !isDirty}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-bold text-white shadow transition-colors hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {lang === 'bn' ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save Changes'}
              </button>

              <p className="text-center text-[11px] text-ink-secondary">
                {product.status === 'approved'
                  ? lang === 'bn'
                    ? 'আপনার বর্তমান অনুমোদিত পণ্যটি লাইভ থাকবে এবং নতুন পরিবর্তন অ্যাডমিন অনুমোদনের জন্য পাঠানো হবে।'
                    : 'Your current approved listing stays live while edits await admin approval.'
                  : lang === 'bn'
                  ? 'সংরক্ষণ করলে পুনরায় অ্যাডমিন অনুমোদনের জন্য পাঠানো হবে।'
                  : 'Saving sends edits back to admin approval.'}
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                {product.status !== 'archived' && (
                  <button
                    type="button"
                    disabled={Boolean(actionLoading)}
                    onClick={onRequestUnlist}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded border border-border bg-surface-warm px-3 text-xs font-bold text-ink-primary hover:border-brand-primary disabled:opacity-50"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    {lang === 'bn' ? 'আনলিস্ট' : 'Unlist'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={Boolean(actionLoading)}
                  onClick={onRequestDelete}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-800 hover:bg-rose-600 hover:text-white disabled:opacity-50 ${
                    product.status === 'archived' ? 'col-span-2' : ''
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                </button>
              </div>

              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-[38px] w-full items-center justify-center rounded border border-border bg-input px-4 text-xs font-bold text-ink-primary hover:border-brand-primary hover:bg-surface-warm"
              >
                {lang === 'bn' ? 'পেছনে যান' : 'Back'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
