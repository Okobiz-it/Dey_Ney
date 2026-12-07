'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  FileText,
  Globe,
  ImagePlus,
  Layers,
  Plus,
  Search,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { BD_DIVISION_NAMES, BD_DIVISIONS, getDivisionForDistrict, portalFetch, resolveAssetUrl } from '@/lib/api';
import { ScrollableSelect } from './ScrollableSelect';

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
  const [childCategoryId, setChildCategoryId] = useState('');
  const [priceType, setPriceType] = useState<'fixed' | 'starting' | 'on_request'>(
    initialProduct?.priceType || 'fixed'
  );
  const [price, setPrice] = useState(
    initialProduct?.price !== null && initialProduct?.price !== undefined
      ? String(initialProduct.price)
      : ''
  );
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>(
    initialProduct?.discountType === 'fixed' ? 'fixed' : 'percent'
  );
  const [discountValue, setDiscountValue] = useState(
    initialProduct?.discountValue
      ? String(initialProduct.discountValue)
      : initialProduct?.discountPercent
      ? String(initialProduct.discountPercent)
      : ''
  );
  const [availability, setAvailability] = useState(initialProduct?.availability || 'in_stock');
  const [inventoryQuantity, setInventoryQuantity] = useState(
    initialProduct?.inventoryQuantity !== null && initialProduct?.inventoryQuantity !== undefined
      ? String(initialProduct.inventoryQuantity)
      : ''
  );
  const [locationDivision, setLocationDivision] = useState(
    initialProduct?.locationDivision || getDivisionForDistrict(initialProduct?.locationDistrict)
  );
  const [locationDistrict, setLocationDistrict] = useState(initialProduct?.locationDistrict || 'Dhaka');
  const [streetAddress, setStreetAddress] = useState(initialProduct?.streetAddress || '');
  const [condition, setCondition] = useState<'new' | 'like_new' | 'good' | 'fair' | 'used'>(
    initialProduct?.condition || 'new'
  );
  const [listingType, setListingType] = useState<'sell' | 'deal' | 'donate'>(
    initialProduct?.listingType || 'sell'
  );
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
      const entries = Object.entries(raw).map(([key, value]) => ({ key, value: String(value) }));
      return entries.length > 0 ? entries : [{ key: '', value: '' }];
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
  const childCats = allCats.filter((c) => String(c.parentId) === String(subcategoryId));

  // If editing a product whose subcategoryId is a Level 3 Child Category, resolve its Level 2 Subcategory
  useEffect(() => {
    const rawSubId = initialProduct?.subcategoryId?._id || initialProduct?.subcategoryId;
    if (!rawSubId || allCats.length === 0) return;
    const match = allCats.find((c) => String(c._id) === String(rawSubId));
    if (match?.parentId && String(match.parentId) !== String(categoryId)) {
      setSubcategoryId(String(match.parentId));
      setChildCategoryId(String(match._id));
    }
  }, [initialProduct, allCats, categoryId]);

  // Auto-load saved Admin Default Location when creating a new official product
  useEffect(() => {
    if (mode !== 'admin_create') return;
    portalFetch<{ defaultDivision?: string; defaultDistrict?: string; defaultStreetAddress?: string }>(
      '/analytics/settings'
    )
      .then((res) => {
        const s = res.data;
        if (!s) return;
        if (s.defaultDivision) setLocationDivision(s.defaultDivision);
        if (s.defaultDistrict) setLocationDistrict(s.defaultDistrict);
        if (s.defaultStreetAddress) setStreetAddress(s.defaultStreetAddress);
      })
      .catch(() => undefined);
  }, [mode]);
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
      subcategoryId: childCategoryId || subcategoryId || null,
      condition,
      listingType,
      priceType: listingType === 'donate' ? 'fixed' : priceType,
      price: listingType === 'donate' ? 0 : priceType === 'on_request' ? null : Number(price),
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
          : Number(price) > 0
          ? Math.min(99, Math.round((Math.max(0, Number(discountValue)) / Number(price)) * 100))
          : 0,
      availability,
      inventoryQuantity: inventoryQuantity !== '' ? Number(inventoryQuantity) : null,
      locationDivision,
      locationDistrict,
      streetAddress: streetAddress || undefined,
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
      className="space-y-6"
    >
      {initialProduct?.status === 'rejected' && initialProduct.rejectionReason && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 shadow-sm">
          <strong>Moderation Rejection Reason:</strong> {initialProduct.rejectionReason}
        </div>
      )}

      {initialProduct?.hasPendingRevision && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          A revision of this approved listing is currently awaiting administrator re-approval. Your
          previously approved version remains live on the marketplace until reviewed.
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 shadow-sm">
          {successMsg}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left Main Content (8/12) */}
        <div className="space-y-6 xl:col-span-8">
          {/* Basic Details Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-border pb-3">
              <FileText className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Basic Product Information</h2>
            </div>

            <div className="space-y-4">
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
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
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
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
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
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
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
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-background p-3.5 text-sm leading-relaxed focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Category & Location Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-border pb-3">
              <Layers className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Category &amp; Regional Placement</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-semibold text-ink-primary">
                  Category *
                </label>
                <ScrollableSelect
                  id="prod-cat"
                  required
                  value={categoryId}
                  onValueChange={(val) => {
                    setCategoryId(val);
                    setSubcategoryId('');
                    setChildCategoryId('');
                  }}
                  placeholder="Select category"
                  options={[
                    { value: '', label: 'Select category' },
                    ...parentCats.map((c) => ({ value: c._id, label: c.name })),
                  ]}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-subcat" className="block text-xs font-semibold text-ink-primary">
                  Subcategory
                </label>
                <ScrollableSelect
                  id="prod-subcat"
                  value={subcategoryId}
                  onValueChange={(val) => {
                    setSubcategoryId(val);
                    setChildCategoryId('');
                  }}
                  options={[
                    { value: '', label: 'None' },
                    ...subCats.map((c) => ({ value: c._id, label: c.name })),
                  ]}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-childcat" className="block text-xs font-semibold text-ink-primary">
                  Child Category
                </label>
                <ScrollableSelect
                  id="prod-childcat"
                  disabled={childCats.length === 0}
                  value={childCategoryId}
                  onValueChange={(val) => setChildCategoryId(val)}
                  options={[
                    { value: '', label: childCats.length === 0 ? 'No child categories' : 'None' },
                    ...childCats.map((c) => ({ value: c._id, label: c.name })),
                  ]}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="prod-division" className="block text-xs font-semibold text-ink-primary">
                  Division *
                </label>
                <ScrollableSelect
                  id="prod-division"
                  value={locationDivision}
                  onValueChange={(nextDiv) => {
                    setLocationDivision(nextDiv);
                    const firstDist = (BD_DIVISIONS[nextDiv] || ['Dhaka'])[0];
                    setLocationDistrict(firstDist);
                  }}
                  options={BD_DIVISION_NAMES.map((div) => ({ value: div, label: div }))}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-district" className="block text-xs font-semibold text-ink-primary">
                  District *
                </label>
                <ScrollableSelect
                  id="prod-district"
                  value={locationDistrict}
                  onValueChange={(val) => setLocationDistrict(val)}
                  options={(BD_DIVISIONS[locationDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                    value: d,
                    label: d,
                  }))}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-street" className="block text-xs font-semibold text-ink-primary">
                  Street Address
                </label>
                <input
                  id="prod-street"
                  placeholder="House, Road, Area"
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="prod-condition" className="block text-xs font-semibold text-ink-primary">
                  Product Condition
                </label>
                <ScrollableSelect
                  id="prod-condition"
                  value={condition}
                  onValueChange={(val) => setCondition(val as any)}
                  className="mt-1.5"
                  buttonClassName="min-h-[42px] bg-background"
                  options={[
                    { value: 'new', label: 'Brand New' },
                    { value: 'like_new', label: 'Used – Like New' },
                    { value: 'good', label: 'Used – Good' },
                    { value: 'fair', label: 'Used – Fair' },
                    { value: 'used', label: 'Used' },
                  ]}
                />
              </div>

              <div>
                <label htmlFor="prod-listingtype" className="block text-xs font-semibold text-ink-primary">
                  Listing Type
                </label>
                <ScrollableSelect
                  id="prod-listingtype"
                  value={listingType}
                  onValueChange={(val) => {
                    const nextVal = val as 'sell' | 'deal' | 'donate';
                    setListingType(nextVal);
                    if (nextVal === 'donate') {
                      setPriceType('fixed');
                      setPrice('0');
                    }
                  }}
                  className="mt-1.5"
                  buttonClassName="min-h-[42px] bg-background"
                  options={[
                    { value: 'sell', label: 'Sell Product' },
                    { value: 'deal', label: 'Great Deal / Discounted' },
                    { value: 'donate', label: 'Give for Free (Donate)' },
                  ]}
                />
              </div>
            </div>
          </section>

          {/* Specifications Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-brand-primary" />
                <h2 className="text-sm font-bold text-ink-primary">Specifications &amp; Attributes</h2>
              </div>
              <button
                type="button"
                onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-primary/30 bg-brand-primary/5 px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-primary/10"
              >
                <Plus className="h-3.5 w-3.5" /> Add Attribute
              </button>
            </div>

            <div className="space-y-2.5">
              {specs.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    placeholder="Attribute (e.g. Material)"
                    value={row.key}
                    onChange={(e) =>
                      setSpecs((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                      )
                    }
                    className="col-span-5 min-h-[40px] rounded-lg border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none"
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
                    className="col-span-6 min-h-[40px] rounded-lg border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Remove specification"
                    onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex items-center justify-center rounded-lg border border-border text-danger hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* SEO & Discovery Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <Search className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Search &amp; SEO Metadata</h2>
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
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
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
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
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
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Sidebar (4/12) */}
        <div className="space-y-6 xl:col-span-4">
          {/* Pricing & Inventory Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <Globe className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Pricing &amp; Inventory</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <div>
                <label htmlFor="prod-pricetype" className="block text-xs font-semibold text-ink-primary">
                  Pricing Model
                </label>
                <ScrollableSelect
                  id="prod-pricetype"
                  value={priceType}
                  onValueChange={(val) => setPriceType(val as any)}
                  className="mt-1.5"
                  buttonClassName="min-h-[42px] bg-background"
                  options={[
                    { value: 'fixed', label: 'Fixed Price (৳)' },
                    { value: 'starting', label: 'Starting Price (From ৳)' },
                    { value: 'on_request', label: 'Price on Request' },
                  ]}
                />
              </div>

              <div>
                <label htmlFor="prod-price" className="block text-xs font-semibold text-ink-primary">
                  Price (BDT ৳)
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min={0}
                  disabled={priceType === 'on_request' || listingType === 'donate'}
                  required={priceType !== 'on_request' && listingType !== 'donate'}
                  value={listingType === 'donate' ? '0' : priceType === 'on_request' ? '' : price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm disabled:opacity-50 focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="prod-discount" className="block text-xs font-semibold text-ink-primary">
                  Discount (Optional)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="prod-discount"
                    type="number"
                    min={0}
                    max={discountType === 'percent' ? 99 : undefined}
                    placeholder={discountType === 'percent' ? 'e.g. 15' : 'e.g. 200'}
                    disabled={priceType === 'on_request' || listingType === 'donate'}
                    value={listingType === 'donate' || priceType === 'on_request' ? '' : discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="min-h-[42px] w-full flex-1 rounded-lg border border-border bg-background px-3 text-sm disabled:opacity-50 focus:border-brand-primary focus:outline-none"
                  />
                  <ScrollableSelect
                    ariaLabel="Discount type"
                    value={discountType}
                    onValueChange={(val) => setDiscountType(val as 'percent' | 'fixed')}
                    disabled={priceType === 'on_request' || listingType === 'donate'}
                    className="w-36 shrink-0"
                    buttonClassName="min-h-[42px] bg-background text-xs font-semibold"
                    options={[
                      { value: 'percent', label: '% Percent' },
                      { value: 'fixed', label: '৳ Fixed Taka' },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-avail" className="block text-xs font-semibold text-ink-primary">
                  Availability
                </label>
                <ScrollableSelect
                  id="prod-avail"
                  value={availability}
                  onValueChange={setAvailability}
                  className="mt-1.5"
                  buttonClassName="min-h-[42px] bg-background"
                  options={[
                    { value: 'in_stock', label: 'In Stock' },
                    { value: 'made_to_order', label: 'Made to Order' },
                    { value: 'out_of_stock', label: 'Out of Stock' },
                    { value: 'discontinued', label: 'Discontinued' },
                  ]}
                />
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
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Product Media Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Product Images</h2>
                <p className="text-[11px] text-ink-secondary">JPEG, PNG, or WebP up to 5MB (max 3)</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-secondary">
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? 'Uploading...' : 'Upload'}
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

            {images.length > 0 ? (
              <div className="grid grid-cols-3 gap-2.5">
                {images.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="relative overflow-hidden rounded-lg border border-border bg-background p-1.5"
                  >
                    <img
                      src={resolveAssetUrl(img.variants?.thumb || img.url)}
                      alt={img.alt || 'Upload preview'}
                      className="aspect-square w-full rounded object-cover"
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) =>
                            prev.map((item, i) => ({ ...item, isMain: i === idx }))
                          )
                        }
                        className={`rounded px-1.5 py-0.5 font-semibold ${
                          img.isMain
                            ? 'bg-brand-primary text-white'
                            : 'bg-surface-warm text-ink-secondary'
                        }`}
                      >
                        {img.isMain ? 'Main' : 'Set Main'}
                      </button>
                      <button
                        type="button"
                        aria-label="Remove image"
                        onClick={() => {
                          const target = images[idx];
                          setImages((prev) => prev.filter((_, i) => i !== idx));
                          const deleteKey = target?.key || target?.url;
                          if (deleteKey) {
                            void portalFetch('/uploads/images', {
                              method: 'DELETE',
                              body: JSON.stringify({ key: deleteKey }),
                            }).catch(() => undefined);
                          }
                        }}
                        className="rounded p-1 text-danger hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center text-xs text-ink-secondary">
                No images uploaded yet. Add up to 3 product photos.
              </div>
            )}
          </section>

          {/* Publishing & Visibility Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <Truck className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Visibility &amp; Actions</h2>
            </div>

            <div className="space-y-3 text-sm">
              <label className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3.5 py-2.5">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="h-4 w-4 accent-brand-primary"
                />
                <span className="text-xs font-medium text-ink-primary">
                  Courier / Delivery Eligible
                </span>
              </label>

              {isAdmin && (
                <label className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3.5 py-2.5">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className="text-xs font-medium text-ink-primary">
                    Feature on Homepage
                  </span>
                </label>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2.5 border-t border-border pt-4">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] w-full rounded-lg bg-brand-primary px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-secondary disabled:opacity-50"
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

              {!isAdmin && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void submitForm('draft')}
                  className="min-h-[40px] w-full rounded-lg border border-border bg-surface-warm px-4 text-sm font-medium text-ink-primary hover:border-brand-primary disabled:opacity-50"
                >
                  Save Draft
                </button>
              )}

              <button
                type="button"
                onClick={() => router.back()}
                className="min-h-[40px] w-full rounded-lg border border-border bg-background px-4 text-sm font-medium text-ink-secondary hover:bg-surface-warm"
              >
                Back
              </button>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
