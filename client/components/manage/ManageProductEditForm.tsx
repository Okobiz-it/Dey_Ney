'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ImagePlus, Loader2, Save, Trash2, X } from 'lucide-react';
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
  rejectionReason?: string;
  expiresAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export function ManageProductEditForm({
  product,
  password,
  onSaved,
  onCancel,
  onError,
}: {
  product: ManagedProduct;
  password: string;
  onSaved: (updated: ManagedProduct, msg: string) => void;
  onCancel: () => void;
  onError: (msg: string) => void;
}) {
  const { lang } = useLanguage();
  const categoriesQuery = useQuery({
    queryKey: ['categories', 'manage-edit'],
    queryFn: () =>
      apiFetch<{ categories: FlatCategory[] }>('/categories').then((r) => r.data.categories),
  });

  const initialCatId =
    typeof product.categoryId === 'object' ? product.categoryId?._id || '' : product.categoryId || '';
  const initialSubId =
    typeof product.subcategoryId === 'object'
      ? product.subcategoryId?._id || ''
      : product.subcategoryId || '';

  const [title, setTitle] = useState(product.title || '');
  const [titleBn, setTitleBn] = useState(product.titleBn || '');
  const [categoryId, setCategoryId] = useState(initialCatId);
  const [subcategoryId, setSubcategoryId] = useState(initialSubId);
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
  const [images, setImages] = useState<ProductImageItem[]>(product.images || []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const allCats = categoriesQuery.data || [];
  const topCats = allCats.filter((c) => !c.parentId);
  const subCats = allCats.filter((c) => String(c.parentId) === String(categoryId));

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (images.length === 0) {
      onError(lang === 'bn' ? 'অন্তত একটি ছবি থাকতে হবে।' : 'At least one product photo is required.');
      return;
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
            subcategoryId: subcategoryId || null,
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
            specifications: product.specifications || {},
            images,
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
    <form onSubmit={handleSubmit} className="space-y-5 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="text-base font-bold text-ink-primary">
            {lang === 'bn' ? 'পণ্য সম্পাদনা করুন' : 'Edit Listing'}
          </h2>
          <p className="text-xs text-ink-secondary">
            {lang === 'bn'
              ? 'পরিবর্তন সংরক্ষণ করলে পণ্যটি পুনরায় অ্যাডমিন অনুমোদনের জন্য পাঠানো হবে।'
              : 'Saving changes will send your listing back to admin approvals before going live.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[34px] items-center gap-1 rounded border border-border bg-surface-warm px-3 text-xs font-semibold text-ink-primary hover:border-brand-primary"
        >
          <X className="h-3.5 w-3.5" />
          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-ink-primary">
            {lang === 'bn' ? 'পণ্যের নাম (ইংরেজি) *' : 'Product Title *'}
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
            onValueChange={setSubcategoryId}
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
            {lang === 'bn' ? 'অবস্থা *' : 'Condition *'}
          </label>
          <ScrollableSelect
            value={condition}
            onValueChange={(v) => setCondition(v as ProductCondition)}
            className="mt-1"
            buttonClassName="min-h-[40px] bg-input text-sm"
            options={[
              { value: 'new', label: lang === 'bn' ? 'নতুন' : 'Brand New' },
              { value: 'like_new', label: lang === 'bn' ? 'নতুনের মতো' : 'Like New' },
              { value: 'good', label: lang === 'bn' ? 'ভালো' : 'Used — Good' },
              { value: 'fair', label: lang === 'bn' ? 'মোটামুটি' : 'Used — Fair' },
              { value: 'used', label: lang === 'bn' ? 'ব্যবহৃত' : 'Used' },
            ]}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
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
              { value: 'sell', label: lang === 'bn' ? 'বিক্রি করুন' : 'Sell' },
              { value: 'donate', label: lang === 'bn' ? 'বিনামূল্যে দিন' : 'Give for Free' },
            ]}
          />
        </div>

        {listingType !== 'donate' && (
          <>
            <div>
              <label className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'দাম (৳)' : 'Price (৳)'}
              </label>
              <input
                type={priceOnRequest ? 'text' : 'number'}
                min={0}
                disabled={priceOnRequest}
                required={!priceOnRequest}
                value={priceOnRequest ? (lang === 'bn' ? 'আলোচনা সাপেক্ষে' : 'Price on request') : price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary disabled:opacity-60 focus:border-brand-primary focus:outline-none"
              />
              <label className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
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
                  className="min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary disabled:opacity-60 focus:border-brand-primary focus:outline-none"
                />
                <ScrollableSelect
                  value={discountType}
                  onValueChange={(v) => setDiscountType(v as 'percent' | 'fixed')}
                  buttonClassName="min-h-[40px] w-20 bg-input text-xs font-semibold"
                  options={[
                    { value: 'percent', label: '%' },
                    { value: 'fixed', label: '৳' },
                  ]}
                />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-ink-primary">
            {lang === 'bn' ? 'বিভাগ' : 'Division'}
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
            {lang === 'bn' ? 'জেলা' : 'District'}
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
          {lang === 'bn' ? 'বিস্তারিত বিবরণ *' : 'Product Description *'}
        </label>
        <textarea
          required
          minLength={10}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 w-full rounded border border-border bg-input p-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-ink-primary">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={deliveryAvailable}
            onChange={(e) => setDeliveryAvailable(e.target.checked)}
          />
          {lang === 'bn' ? 'সারা বাংলাদেশে কুরিয়ার / ডেলিভারি সুবিধা আছে' : 'Courier / Delivery Available'}
        </label>
        <label className="flex items-center gap-2">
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
            placeholder={lang === 'bn' ? 'দিন' : 'Days'}
            value={warrantyDays}
            onChange={(e) => setWarrantyDays(e.target.value)}
            className="min-h-[34px] w-24 rounded border border-border bg-input px-2.5 text-xs text-ink-primary"
          />
        )}
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <p className="text-xs font-semibold text-ink-primary">
          {lang === 'bn' ? `ছবি (${images.length}/3)` : `Photos (${images.length}/3)`}
        </p>
        <div className="flex flex-wrap gap-3">
          {images.map((img, idx) => (
            <div key={img.url + idx} className="relative h-20 w-24 overflow-hidden rounded border border-border bg-input">
              <img src={resolveAssetUrl(img.url)} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                className="absolute right-1 top-1 rounded bg-[#19191a]/80 p-1 text-white hover:bg-rose-600"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
          {images.length < 3 && (
            <label className="flex h-20 w-24 cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-[#989a9e] bg-input text-[10px] font-semibold text-ink-secondary hover:border-brand-primary">
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
              <span className="mt-1">{lang === 'bn' ? 'ছবি যোগ' : 'Add'}</span>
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
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[40px] items-center rounded border border-border bg-surface-warm px-4 text-xs font-bold text-ink-primary hover:border-brand-primary"
        >
          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
        </button>
        <button
          type="submit"
          disabled={saving || uploading}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-brand-primary px-5 text-xs font-bold text-white hover:bg-brand-secondary disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {lang === 'bn' ? 'সংরক্ষণ ও পুনরায় জমা দিন' : 'Save & Send for Approval'}
        </button>
      </div>
    </form>
  );
}
