'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { FlatCategory } from '@/components/sell/sellHelpers';
import { ProductCondition, ProductImageItem } from '@/types/marketplace';
import { ManageProductMainSections } from './ManageProductMainSections';
import { ManageProductSidebarCards } from './ManageProductSidebarCards';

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
  availability?: 'in_stock' | 'out_of_stock' | 'made_to_order' | 'discontinued';
  hasPendingRevision?: boolean;
  pendingRenewal?: boolean;
  renewalRequestedAt?: string | null;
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
  onToggleStock,
  onRequestRenew,
  onRequestUnlist,
  onRequestDelete,
  actionLoading,
  onError,
}: {
  product: ManagedProduct;
  password: string;
  onSaved: (updated: ManagedProduct, msg: string) => void;
  onBack: () => void;
  onToggleStock: (next: 'in_stock' | 'out_of_stock') => void;
  onRequestRenew: () => void;
  onRequestUnlist: () => void;
  onRequestDelete: () => void;
  actionLoading: 'unlist' | 'delete' | 'stock' | 'renew' | null;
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
  const [brandId, setBrandId] = useState('');
  const [modelId, setModelId] = useState('');
  const chainHydratedRef = useRef(false);
  const [resolvedInitialChain, setResolvedInitialChain] = useState<{
    subcategoryId: string;
    childCategoryId: string;
    brandId: string;
    modelId: string;
  }>({ subcategoryId: initialSubRef, childCategoryId: '', brandId: '', modelId: '' });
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
    return entries.map(([key, value]) => ({ key, value }));
  });
  const [images, setImages] = useState<ProductImageItem[]>(product.images || []);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const subCats = allCats.filter((c) => String(c.parentId) === String(categoryId));
  const childCats = allCats.filter((c) => String(c.parentId) === String(subcategoryId));
  const brandCats = allCats.filter((c) => String(c.parentId) === String(childCategoryId));
  const modelCats = allCats.filter((c) => String(c.parentId) === String(brandId));

  useEffect(() => {
    if (chainHydratedRef.current || !initialSubRef || allCats.length === 0) return;
    const byId = new Map(allCats.map((c) => [String(c._id), c]));
    const chain: FlatCategory[] = [];
    let cur = byId.get(String(initialSubRef));
    const seen = new Set<string>();
    while (cur && !seen.has(String(cur._id)) && chain.length < 6) {
      seen.add(String(cur._id));
      chain.unshift(cur);
      cur = cur.parentId ? byId.get(String(cur.parentId)) : undefined;
    }
    const nextChain = {
      subcategoryId: chain[1]?._id || '',
      childCategoryId: chain[2]?._id || '',
      brandId: chain[3]?._id || '',
      modelId: chain[4]?._id || '',
    };
    if (chain.length >= 2) {
      setSubcategoryId(nextChain.subcategoryId);
      setChildCategoryId(nextChain.childCategoryId);
      setBrandId(nextChain.brandId);
      setModelId(nextChain.modelId);
      setResolvedInitialChain(nextChain);
    }
    chainHydratedRef.current = true;
  }, [initialSubRef, allCats]);

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        title: product.title || '',
        titleBn: product.titleBn || '',
        categoryId: initialCatId,
        subcategoryId: resolvedInitialChain.subcategoryId,
        childCategoryId: resolvedInitialChain.childCategoryId,
        brandId: resolvedInitialChain.brandId,
        modelId: resolvedInitialChain.modelId,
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
        specs: Object.entries(product.specifications || {}).map(([key, value]) => ({ key, value })),
        images: (product.images || []).map((i) => ({ url: i.url, isMain: i.isMain })),
      }),
    [product, initialCatId, resolvedInitialChain]
  );

  const currentSnapshot = JSON.stringify({
    title, titleBn, categoryId, subcategoryId, childCategoryId, brandId, modelId, condition, listingType,
    priceOnRequest, price, discountType, discountValue, shortDescription, description,
    deliveryAvailable, hasWarranty, warrantyDays, locationDivision, locationDistrict,
    streetAddress, specs, images: images.map((i) => ({ url: i.url, isMain: i.isMain })),
  });

  const isDirty = currentSnapshot !== initialSnapshot;
  const badge = statusMeta(product.status, lang);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const formData = new FormData();
      Array.from(files)
        .slice(0, Math.max(1, 5 - images.length))
        .forEach((f) => formData.append('images', f));
      const res = await apiFetch<
        { key?: string; url: string; variants?: { thumb?: string; medium?: string } }[]
      >('/uploads/public-images', { method: 'POST', body: formData });
      const uploaded = res.data || [];
      setImages((prev) =>
        [
          ...prev,
          ...uploaded.map((u, idx) => ({
            url: u.url, key: u.key, variants: u.variants, isMain: prev.length === 0 && idx === 0,
          })),
        ].slice(0, 5)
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
    if (specs.some((r) => !r.key.trim() || !r.value.trim())) {
      onError(
        lang === 'bn'
          ? 'পণ্যের বৈশিষ্ট্যের সব খালি ঘর পূরণ করুন অথবা মুছে ফেলুন।'
          : 'Please complete or remove empty specification rows before saving.'
      );
      return;
    }
    const specRecord: Record<string, string> = {};
    for (const row of specs) {
      if (row.key.trim() && row.value.trim()) specRecord[row.key.trim()] = row.value.trim();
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
            password, title, titleBn: titleBn || undefined, categoryId,
            subcategoryId:
              modelId && modelId !== '__others__'
                ? modelId
                : brandId && brandId !== '__others__'
                ? brandId
                : childCategoryId && childCategoryId !== '__others__'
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
            {product.status === 'approved' && product.pendingRenewal && (
              <span className="rounded border border-blue-300 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-900">
                {lang === 'bn' ? 'নবায়ন অনুমোদনের অপেক্ষায়' : 'Renewal Pending Approval'}
              </span>
            )}
            {product.availability === 'out_of_stock' && (
              <span className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                {lang === 'bn' ? 'স্টক শেষ' : 'Stock Out'}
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
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded border border-border bg-input px-3.5 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'bn' ? 'লাইভ পণ্য দেখুন' : 'View Full Details'}
          </Link>
        )}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <ManageProductMainSections
          title={title} setTitle={setTitle}
          titleBn={titleBn} setTitleBn={setTitleBn}
          shortDescription={shortDescription} setShortDescription={setShortDescription}
          description={description} setDescription={setDescription}
          categoryId={categoryId} setCategoryId={setCategoryId}
          subcategoryId={subcategoryId} setSubcategoryId={setSubcategoryId}
          childCategoryId={childCategoryId} setChildCategoryId={setChildCategoryId}
          brandId={brandId} setBrandId={setBrandId}
          modelId={modelId} setModelId={setModelId}
          topCats={topCats} subCats={subCats} childCats={childCats}
          brandCats={brandCats} modelCats={modelCats}
          locationDivision={locationDivision} setLocationDivision={setLocationDivision}
          locationDistrict={locationDistrict} setLocationDistrict={setLocationDistrict}
          streetAddress={streetAddress} setStreetAddress={setStreetAddress}
          condition={condition} setCondition={setCondition}
          listingType={listingType} setListingType={setListingType}
          setPrice={setPrice} setPriceOnRequest={setPriceOnRequest}
          setDiscountValue={setDiscountValue}
          specs={specs} setSpecs={setSpecs}
        />

        <ManageProductSidebarCards
          status={product.status}
          availability={product.availability}
          expiresAt={product.expiresAt}
          pendingRenewal={Boolean(product.pendingRenewal)}
          listingType={listingType}
          price={price} setPrice={setPrice}
          priceOnRequest={priceOnRequest} setPriceOnRequest={setPriceOnRequest}
          discountType={discountType} setDiscountType={setDiscountType}
          discountValue={discountValue} setDiscountValue={setDiscountValue}
          images={images} setImages={setImages}
          draggedIdx={draggedIdx} setDraggedIdx={setDraggedIdx}
          reorderImages={reorderImages}
          uploading={uploading} handleUpload={handleUpload}
          deliveryAvailable={deliveryAvailable} setDeliveryAvailable={setDeliveryAvailable}
          hasWarranty={hasWarranty} setHasWarranty={setHasWarranty}
          warrantyDays={warrantyDays} setWarrantyDays={setWarrantyDays}
          saving={saving} isDirty={isDirty}
          actionLoading={actionLoading}
          onToggleStock={onToggleStock}
          onRequestRenew={onRequestRenew}
          onRequestUnlist={onRequestUnlist}
          onRequestDelete={onRequestDelete}
          onBack={onBack}
        />
      </div>
    </form>
  );
}
