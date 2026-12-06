'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Tag,
  Trash2,
} from 'lucide-react';
import { API_BASE_URL, apiFetch, BD_DISTRICTS, resolveAssetUrl } from '@/lib/api';
import { CategoryItem, ListingType, ProductCondition, ProductImageItem } from '@/types/marketplace';

export default function PublicSellPage() {
  const categoriesQuery = useQuery({
    queryKey: ['categories', 'sell-page'],
    queryFn: () =>
      apiFetch<{ categories: CategoryItem[] }>('/categories').then((r) => r.data.categories),
  });

  const [sellerName, setSellerName] = useState('');
  const [sellerMobile, setSellerMobile] = useState('');
  const [sellerWhatsapp, setSellerWhatsapp] = useState('');
  const [sellerEmail, setSellerEmail] = useState('');
  const [sellerMessenger, setSellerMessenger] = useState('');
  const [locationDistrict, setLocationDistrict] = useState('Dhaka');

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [condition, setCondition] = useState<ProductCondition>('good');
  const [listingType, setListingType] = useState<ListingType>('sell');
  const [priceType, setPriceType] = useState<'fixed' | 'starting' | 'on_request'>('fixed');
  const [price, setPrice] = useState('');
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<ProductImageItem[]>([]);

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);

  const selectedCat = (categoriesQuery.data || []).find((c) => c._id === categoryId);
  const subcategories = selectedCat?.children || [];

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const formData = new FormData();
      const remaining = Math.max(1, 6 - images.length);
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
      setImages((prev) => [
        ...prev,
        ...uploaded.map((u, idx) => ({
          url: u.url,
          key: u.key,
          variants: u.variants,
          isMain: prev.length === 0 && idx === 0,
        })),
      ]);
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
          sellerMessenger,
          locationDistrict,
          title,
          categoryId,
          subcategoryId: subcategoryId || null,
          condition,
          listingType,
          priceType: listingType === 'donate' ? 'fixed' : priceType,
          price: parsedPrice,
          deliveryAvailable,
          description,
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
        <h1 className="mt-4 text-2xl font-bold text-ink-primary">Listing Submitted for Review!</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Thank you! <strong>{submittedTitle}</strong> has been sent to the DeyNey admin review
          queue. Once approved, it will go live on the marketplace automatically for{' '}
          <strong>2 months</strong>.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/products"
            className="inline-flex min-h-[40px] items-center rounded bg-brand-primary px-5 text-xs font-bold text-white hover:bg-brand-secondary"
          >
            Browse Marketplace
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedTitle(null);
              setTitle('');
              setDescription('');
              setPrice('');
              setImages([]);
            }}
            className="inline-flex min-h-[40px] items-center rounded border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
          >
            Post Another Item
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
              Sell or Share a Product on DeyNey
            </h1>
            <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
              No account needed. Fill out your contact and product details below — just like Facebook
              Marketplace. Admin approves listings before publication, and approved listings remain
              active for 2 months.
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Seller Contact Details */}
        <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
          <h2 className="border-b border-border pb-2.5 text-base font-bold text-ink-primary">
            1. Your Contact Details
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sell-name" className="block text-xs font-semibold text-ink-primary">
                Your Name *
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
                Mobile Number (BD) *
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
                WhatsApp Number *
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
                Location / District *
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

            <div>
              <label htmlFor="sell-email" className="block text-xs font-semibold text-ink-primary">
                Email (Optional)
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

            <div>
              <label htmlFor="sell-messenger" className="block text-xs font-semibold text-ink-primary">
                Messenger Link / Username (Optional)
              </label>
              <input
                id="sell-messenger"
                type="text"
                placeholder="https://m.me/username or @username"
                value={sellerMessenger}
                onChange={(e) => setSellerMessenger(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Product Information */}
        <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
          <h2 className="border-b border-border pb-2.5 text-base font-bold text-ink-primary">
            2. Product Details
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="sell-title" className="block text-xs font-semibold text-ink-primary">
                Product Name *
              </label>
              <input
                id="sell-title"
                type="text"
                required
                minLength={3}
                placeholder="e.g. Samsung Galaxy A54 5G (8/128GB) or Handmade Jute Basket"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sell-cat" className="block text-xs font-semibold text-ink-primary">
                Category *
              </label>
              <select
                id="sell-cat"
                required
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                }}
                className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="">Select Category</option>
                {(categoriesQuery.data || []).map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {subcategories.length > 0 ? (
              <div>
                <label htmlFor="sell-subcat" className="block text-xs font-semibold text-ink-primary">
                  Subcategory (Optional)
                </label>
                <select
                  id="sell-subcat"
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                >
                  <option value="">All in {selectedCat?.name}</option>
                  {subcategories.map((sub) => (
                    <option key={sub._id} value={sub._id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="sell-condition" className="block text-xs font-semibold text-ink-primary">
                  Product Condition *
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
            )}

            {subcategories.length > 0 && (
              <div>
                <label htmlFor="sell-condition-2" className="block text-xs font-semibold text-ink-primary">
                  Product Condition *
                </label>
                <select
                  id="sell-condition-2"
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
            )}

            <div>
              <label htmlFor="sell-type" className="block text-xs font-semibold text-ink-primary">
                Listing Type *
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
                    Pricing Option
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
                      Price (BDT ৳) *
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

            <div className="sm:col-span-2">
              <label htmlFor="sell-desc" className="block text-xs font-semibold text-ink-primary">
                Product Description *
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

            <div className="sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-primary"
                />
                Courier / Delivery Available Across Bangladesh
              </label>
            </div>
          </div>
        </section>

        {/* Section 3: Product Images */}
        <section className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="text-base font-bold text-ink-primary">3. Product Photos * (Up to 6)</h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-brand-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-secondary">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{uploading ? 'Uploading...' : 'Add Photos'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploading || images.length >= 6}
                onChange={(e) => void handleImageUpload(e.target.files)}
                className="hidden"
              />
            </label>
          </div>

          {images.length === 0 ? (
            <p className="rounded border border-dashed border-border bg-background p-8 text-center text-xs text-ink-secondary">
              Click <strong>Add Photos</strong> to upload clear JPEG, PNG, or WebP photos of your product.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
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
            {submitting ? 'Submitting Listing...' : 'Submit Listing for Admin Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
