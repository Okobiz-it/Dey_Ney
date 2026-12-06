'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { BD_DISTRICTS, portalFetch, resolveAssetUrl } from '@/lib/api';

interface CategoryOption {
  _id: string;
  name: string;
  parentId?: string | null;
  attributeSchema?: string[];
}

interface UploadedImage {
  url: string;
  key?: string;
  alt?: string;
  isMain: boolean;
  variants?: { thumb?: string; medium?: string };
}

interface ProductFormProps {
  mode: 'vendor_create' | 'vendor_edit' | 'admin_create' | 'admin_edit';
  initialProduct?: any;
}

export function ProductForm({ mode, initialProduct }: ProductFormProps) {
  const router = useRouter();
  const isAdmin = mode.startsWith('admin');

  const categoriesQuery = useQuery({
    queryKey: ['portal-categories'],
    queryFn: () =>
      portalFetch<{ categories: CategoryOption[] }>('/categories?includeInactive=false').then(
        (r) => r.data.categories
      ),
  });

  const [title, setTitle] = useState(initialProduct?.title || '');
  const [titleBn, setTitleBn] = useState(initialProduct?.titleBn || '');
  const [shortDescription, setShortDescription] = useState(initialProduct?.shortDescription || '');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId?._id || initialProduct?.categoryId || ''
  );
  const [subcategoryId, setSubcategoryId] = useState(
    initialProduct?.subcategoryId?._id || initialProduct?.subcategoryId || ''
  );
  const [priceType, setPriceType] = useState<'fixed' | 'starting' | 'on_request'>(
    initialProduct?.priceType || 'fixed'
  );
  const [price, setPrice] = useState(
    initialProduct?.price !== null && initialProduct?.price !== undefined
      ? String(initialProduct.price)
      : ''
  );
  const [availability, setAvailability] = useState(initialProduct?.availability || 'in_stock');
  const [inventoryQuantity, setInventoryQuantity] = useState(
    initialProduct?.inventoryQuantity !== null && initialProduct?.inventoryQuantity !== undefined
      ? String(initialProduct.inventoryQuantity)
      : ''
  );
  const [locationDistrict, setLocationDistrict] = useState(initialProduct?.locationDistrict || 'Dhaka');
  const [deliveryAvailable, setDeliveryAvailable] = useState(
    initialProduct?.deliveryAvailable ?? true
  );
  const [isFeatured, setIsFeatured] = useState(initialProduct?.isFeatured ?? false);
  const [keywordsText, setKeywordsText] = useState(
    Array.isArray(initialProduct?.searchKeywords) ? initialProduct.searchKeywords.join(', ') : ''
  );
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seoDescription || '');
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>(() => {
    const raw = initialProduct?.specifications;
    if (raw && typeof raw === 'object') {
      return Object.entries(raw).map(([key, value]) => ({ key, value: String(value) }));
    }
    return [{ key: '', value: '' }];
  });
  const [images, setImages] = useState<UploadedImage[]>(initialProduct?.images || []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const allCats = categoriesQuery.data || [];
  const parentCats = allCats.filter((c) => !c.parentId);
  const subCats = allCats.filter((c) => String(c.parentId) === String(categoryId));

  // Populate suggested spec keys when creating and selecting a category
  useEffect(() => {
    if (initialProduct || !categoryId) return;
    const cat = allCats.find((c) => c._id === categoryId);
    if (cat?.attributeSchema?.length && specs.length === 1 && !specs[0].key) {
      setSpecs(cat.attributeSchema.map((k) => ({ key: k, value: '' })));
    }
  }, [categoryId, allCats, initialProduct, specs]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      const remaining = Math.max(1, 3 - images.length);
      Array.from(files)
        .slice(0, remaining)
        .forEach((f) => formData.append('images', f));
      const res = await portalFetch<{ key: string; url: string; variants?: any }[]>(
        '/uploads/images',
        { method: 'POST', body: formData }
      );
      setImages((prev) => {
        const hasMain = prev.some((i) => i.isMain);
        const added = res.data.map((u, idx) => ({
          url: u.url,
          key: u.key,
          alt: title || 'Product image',
          isMain: !hasMain && idx === 0,
          variants: u.variants,
        }));
        return [...prev, ...added].slice(0, 3);
      });
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const submitForm = async (submitAction: 'draft' | 'review' | 'publish') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);

    const specRecord: Record<string, string> = {};
    for (const row of specs) {
      if (row.key.trim() && row.value.trim()) {
        specRecord[row.key.trim()] = row.value.trim();
      }
    }

    const payload = {
      title,
      titleBn: titleBn || undefined,
      shortDescription,
      description,
      categoryId,
      subcategoryId: subcategoryId || null,
      priceType,
      price: priceType === 'on_request' ? null : Number(price),
      availability,
      inventoryQuantity: inventoryQuantity !== '' ? Number(inventoryQuantity) : null,
      locationDistrict,
      deliveryAvailable,
      searchKeywords: keywordsText
        .split(',')
        .map((k: string) => k.trim())
        .filter(Boolean),
      seoTitle: seoTitle || undefined,
      seoDescription: seoDescription || undefined,
      specifications: specRecord,
      images,
      ...(isAdmin
        ? { publishNow: submitAction === 'publish', isFeatured }
        : { submitForReview: submitAction === 'review' }),
    };

    try {
      if (mode === 'vendor_create') {
        await portalFetch('/products/vendor', { method: 'POST', body: JSON.stringify(payload) });
        router.push('/vendor/products');
      } else if (mode === 'vendor_edit') {
        const res = await portalFetch(`/products/vendor/${initialProduct._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setSuccessMsg(res.message);
      } else if (mode === 'admin_create') {
        await portalFetch('/products/admin', { method: 'POST', body: JSON.stringify(payload) });
        router.push('/admin/products');
      } else {
        await portalFetch(`/products/admin/${initialProduct._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setSuccessMsg('Product updated successfully.');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitForm(isAdmin ? 'publish' : 'review');
      }}
      className="space-y-6 rounded border border-border bg-surface p-6"
    >
      {initialProduct?.status === 'rejected' && initialProduct.rejectionReason && (
        <div role="alert" className="rounded border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <strong>Moderation Rejection Reason:</strong> {initialProduct.rejectionReason}
        </div>
      )}

      {initialProduct?.hasPendingRevision && (
        <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          A revision of this approved listing is currently awaiting administrator re-approval. Your
          previously approved version remains live on the marketplace until reviewed.
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          {successMsg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="prod-title" className="block text-xs font-semibold text-ink-primary">
            Product Title *
          </label>
          <input
            id="prod-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="prod-title-bn" className="block text-xs font-semibold text-ink-primary">
            Bangla Title (Optional)
          </label>
          <input
            id="prod-title-bn"
            value={titleBn}
            onChange={(e) => setTitleBn(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="prod-cat" className="block text-xs font-semibold text-ink-primary">
            Category *
          </label>
          <select
            id="prod-cat"
            required
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setSubcategoryId('');
            }}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          >
            <option value="">Select category</option>
            {parentCats.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="prod-subcat" className="block text-xs font-semibold text-ink-primary">
            Subcategory
          </label>
          <select
            id="prod-subcat"
            value={subcategoryId}
            onChange={(e) => setSubcategoryId(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          >
            <option value="">None</option>
            {subCats.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="prod-district" className="block text-xs font-semibold text-ink-primary">
            Location District
          </label>
          <select
            id="prod-district"
            value={locationDistrict}
            onChange={(e) => setLocationDistrict(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          >
            {BD_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="prod-short" className="block text-xs font-semibold text-ink-primary">
          Short Summary * (10–400 chars)
        </label>
        <input
          id="prod-short"
          required
          minLength={10}
          maxLength={400}
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
        />
      </div>

      <div>
        <label htmlFor="prod-desc" className="block text-xs font-semibold text-ink-primary">
          Detailed Description * (min 20 chars)
        </label>
        <textarea
          id="prod-desc"
          required
          minLength={20}
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 w-full rounded border border-border bg-background p-3 text-sm"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div>
          <label htmlFor="prod-pricetype" className="block text-xs font-semibold text-ink-primary">
            Pricing Model
          </label>
          <select
            id="prod-pricetype"
            value={priceType}
            onChange={(e) => setPriceType(e.target.value as any)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          >
            <option value="fixed">Fixed Price (৳)</option>
            <option value="starting">Starting Price (From ৳)</option>
            <option value="on_request">Price on Request</option>
          </select>
        </div>

        <div>
          <label htmlFor="prod-price" className="block text-xs font-semibold text-ink-primary">
            Price (BDT ৳)
          </label>
          <input
            id="prod-price"
            type="number"
            min={0}
            disabled={priceType === 'on_request'}
            required={priceType !== 'on_request'}
            value={priceType === 'on_request' ? '' : price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm disabled:opacity-50"
          />
        </div>

        <div>
          <label htmlFor="prod-avail" className="block text-xs font-semibold text-ink-primary">
            Availability
          </label>
          <select
            id="prod-avail"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          >
            <option value="in_stock">In Stock</option>
            <option value="made_to_order">Made to Order</option>
            <option value="out_of_stock">Out of Stock</option>
            <option value="discontinued">Discontinued</option>
          </select>
        </div>

        <div>
          <label htmlFor="prod-qty" className="block text-xs font-semibold text-ink-primary">
            Stock Qty (Optional)
          </label>
          <input
            id="prod-qty"
            type="number"
            min={0}
            value={inventoryQuantity}
            onChange={(e) => setInventoryQuantity(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded border border-border bg-background px-3 text-sm"
          />
        </div>
      </div>

      {/* Product Images Upload */}
      <div className="space-y-3 rounded border border-border bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">Product Images</h2>
            <p className="text-xs text-ink-secondary">JPEG, PNG, or WebP up to 5MB each (max 3 images)</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-secondary">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            {uploading ? 'Uploading...' : 'Upload Images'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploading || images.length >= 3}
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {images.map((img, idx) => (
              <div key={`${img.url}-${idx}`} className="relative overflow-hidden rounded border border-border bg-surface p-1.5">
                <img
                  src={resolveAssetUrl(img.variants?.thumb || img.url)}
                  alt={img.alt || 'Upload preview'}
                  className="aspect-square w-full rounded object-cover"
                />
                <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) =>
                        prev.map((item, i) => ({ ...item, isMain: i === idx }))
                      )
                    }
                    className={`rounded px-2 py-0.5 font-medium ${
                      img.isMain ? 'bg-brand-primary text-white' : 'bg-surface-warm text-ink-secondary'
                    }`}
                  >
                    {img.isMain ? 'Main' : 'Set Main'}
                  </button>
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded p-1 text-danger hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dynamic Category Specifications */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-primary">Specifications</h2>
          <button
            type="button"
            onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary"
          >
            <Plus className="h-3.5 w-3.5" /> Add Attribute
          </button>
        </div>
        {specs.map((row, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Attribute (e.g. Material)"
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
              placeholder="Value (e.g. Half-Silk Cotton)"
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

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="prod-kw" className="block text-xs font-semibold text-ink-primary">
            Search Keywords (comma separated)
          </label>
          <input
            id="prod-kw"
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            placeholder="jamdani, saree, handloom"
            className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="prod-seotitle" className="block text-xs font-semibold text-ink-primary">
            SEO Title (Optional)
          </label>
          <input
            id="prod-seotitle"
            value={seoTitle}
            onChange={(e) => setSeoTitle(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="prod-seodesc" className="block text-xs font-semibold text-ink-primary">
            SEO Description (Optional)
          </label>
          <input
            id="prod-seodesc"
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-6 text-sm">
        <label className="inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={deliveryAvailable}
            onChange={(e) => setDeliveryAvailable(e.target.checked)}
            className="h-4 w-4 accent-brand-primary"
          />
          Courier / Delivery Eligible
        </label>

        {isAdmin && (
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-4 w-4 accent-brand-primary"
            />
            Feature on Homepage
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="min-h-[42px] rounded border border-border px-4 text-sm font-medium text-ink-primary hover:bg-surface-warm"
        >
          Back
        </button>

        {!isAdmin && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void submitForm('draft')}
            className="min-h-[42px] rounded border border-border bg-surface-warm px-4 text-sm font-medium text-ink-primary hover:border-brand-primary disabled:opacity-50"
          >
            Save Draft
          </button>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] rounded bg-brand-primary px-5 text-sm font-semibold text-white hover:bg-brand-secondary disabled:opacity-50"
        >
          {saving
            ? 'Saving...'
            : isAdmin
            ? mode === 'admin_create'
              ? 'Publish Official Product'
              : 'Save Changes'
            : initialProduct?.status === 'approved'
            ? 'Submit Revision for Re-Approval'
            : 'Submit for Admin Approval'}
        </button>
      </div>
    </form>
  );
}
