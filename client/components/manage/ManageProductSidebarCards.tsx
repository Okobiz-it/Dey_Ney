'use client';

import { useState } from 'react';
import {
  Clock,
  DollarSign,
  EyeOff,
  GripVertical,
  ImagePlus,
  Loader2,
  PackageCheck,
  PackageX,
  Play,
  RefreshCw,
  Save,
  Trash2,
  Truck,
} from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { extractYouTubeVideoId, getYouTubeThumbUrl, getYouTubeWatchUrl } from '@/lib/youtube';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { ProductImageItem } from '@/types/marketplace';

export function ManageProductSidebarCards(props: {
  status: string;
  availability?: 'in_stock' | 'out_of_stock' | 'made_to_order' | 'discontinued';
  expiresAt?: string | null;
  pendingRenewal?: boolean;
  listingType: 'sell' | 'donate';
  price: string;
  setPrice: (v: string) => void;
  priceOnRequest: boolean;
  setPriceOnRequest: (v: boolean) => void;
  discountType: 'percent' | 'fixed';
  setDiscountType: (v: 'percent' | 'fixed') => void;
  discountValue: string;
  setDiscountValue: (v: string) => void;
  images: ProductImageItem[];
  setImages: React.Dispatch<React.SetStateAction<ProductImageItem[]>>;
  draggedIdx: number | null;
  setDraggedIdx: (v: number | null) => void;
  reorderImages: (from: number, to: number) => void;
  uploading: boolean;
  handleUpload: (files: FileList | null) => Promise<void>;
  deliveryAvailable: boolean;
  setDeliveryAvailable: (v: boolean) => void;
  hasWarranty: boolean;
  setHasWarranty: (v: boolean) => void;
  warrantyDays: string;
  setWarrantyDays: (v: string) => void;
  saving: boolean;
  isDirty: boolean;
  actionLoading: 'unlist' | 'delete' | 'stock' | 'renew' | null;
  onToggleStock: (next: 'in_stock' | 'out_of_stock') => void;
  onRequestRenew: () => void;
  onRequestUnlist: () => void;
  onRequestDelete: () => void;
  onBack: () => void;
}) {
  const {
    status,
    availability,
    expiresAt,
    pendingRenewal,
    listingType,
    price,
    setPrice,
    priceOnRequest,
    setPriceOnRequest,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    images,
    setImages,
    draggedIdx,
    setDraggedIdx,
    reorderImages,
    uploading,
    handleUpload,
    deliveryAvailable,
    setDeliveryAvailable,
    hasWarranty,
    setHasWarranty,
    warrantyDays,
    setWarrantyDays,
    saving,
    isDirty,
    actionLoading,
    onToggleStock,
    onRequestRenew,
    onRequestUnlist,
    onRequestDelete,
    onBack,
  } = props;
  const { lang } = useLanguage();
  const isOutOfStock = availability === 'out_of_stock';
  const expiryInfo = (() => {
    if (status !== 'approved' || !expiresAt) return null;
    const target = new Date(expiresAt);
    if (Number.isNaN(target.getTime())) return null;
    const diffMs = target.getTime() - Date.now();
    const expired = diffMs <= 0;
    const totalHours = Math.max(0, Math.floor(diffMs / 3600000));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const formattedDate = target.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return { expired, days, hours, formattedDate };
  })();
  const [youtubeInput, setYoutubeInput] = useState('');
  const [youtubeError, setYoutubeError] = useState<string | null>(null);

  const handleAddYouTubeVideo = () => {
    setYoutubeError(null);
    if (images.length >= 5) {
      setYoutubeError(
        lang === 'bn' ? 'সর্বোচ্চ ৫টি ছবি বা ভিডিও যোগ করা যাবে।' : 'Maximum 5 photos/videos allowed.'
      );
      return;
    }
    const videoId = extractYouTubeVideoId(youtubeInput);
    if (!videoId) {
      setYoutubeError(
        lang === 'bn'
          ? 'সঠিক YouTube ভিডিও লিংক দিন।'
          : 'Please enter a valid YouTube video URL.'
      );
      return;
    }
    if (images.some((item) => (item.videoId || extractYouTubeVideoId(item.url)) === videoId)) {
      setYoutubeError(
        lang === 'bn' ? 'এই ভিডিওটি আগেই যোগ করা হয়েছে।' : 'This video is already added.'
      );
      return;
    }
    const thumb = getYouTubeThumbUrl(videoId);
    setImages((prev) =>
      [
        ...prev,
        {
          url: getYouTubeWatchUrl(videoId),
          type: 'video' as const,
          videoId,
          alt: 'YouTube video',
          isMain: prev.length === 0,
          variants: { thumb, medium: thumb },
        },
      ].slice(0, 5)
    );
    setYoutubeInput('');
  };

  return (
    <div className="space-y-5 lg:col-span-4">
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

      <section className="space-y-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div>
            <h2 className="text-sm font-bold text-ink-primary">
              {lang === 'bn' ? 'পণ্যের ছবি ও ভিডিও' : 'Product Images & Videos'}
            </h2>
            <p className="text-[11px] text-ink-secondary">
              {lang === 'bn'
                ? 'JPEG, PNG, WebP বা YouTube লিংক (সর্বোচ্চ ৫টি)'
                : 'JPEG, PNG, WebP up to 5MB or YouTube URL (max 5)'}
            </p>
          </div>
          <span className="rounded border border-border bg-surface-warm px-2 py-0.5 text-[11px] font-bold text-ink-primary">
            {images.length}/5
          </span>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {images.map((img, idx) => {
              const videoId =
                img.type === 'video'
                  ? img.videoId || extractYouTubeVideoId(img.url)
                  : extractYouTubeVideoId(img.url);
              const isVideo = Boolean(videoId);
              const thumbSrc = videoId
                ? getYouTubeThumbUrl(videoId)
                : resolveAssetUrl(img.variants?.thumb || img.url);
              return (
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
                  <div className="relative">
                    <img
                      src={thumbSrc}
                      alt={isVideo ? 'YouTube video' : ''}
                      className="aspect-[4/3] w-full rounded object-cover"
                    />
                    {isVideo && (
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded bg-black/25">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow">
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                        </span>
                      </span>
                    )}
                  </div>
                  <GripVertical className="absolute left-1.5 top-1.5 h-3.5 w-3.5 rounded bg-black/55 p-0.5 text-white" />
                  <div className="mt-1 flex items-center justify-between gap-1 px-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) =>
                          prev.map((im, i) => ({ ...im, isMain: i === idx }))
                        )
                      }
                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                        img.isMain
                          ? 'bg-brand-primary text-white'
                          : 'bg-surface-warm text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {img.isMain
                        ? lang === 'bn'
                          ? 'মূল'
                          : 'Main'
                        : lang === 'bn'
                        ? 'মূল করুন'
                        : 'Set Main'}
                    </button>
                    <button
                      type="button"
                      aria-label={isVideo ? 'Remove video' : 'Remove image'}
                      onClick={() =>
                        setImages((prev) => {
                          const next = prev.filter((_, i) => i !== idx);
                          if (next.length > 0 && !next.some((item) => item.isMain)) {
                            next[0] = { ...next[0], isMain: true };
                          }
                          return next;
                        })
                      }
                      className="rounded p-0.5 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {images.length < 5 && (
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
                ? `আরও ${5 - images.length}টি ছবি বা ভিডিও যোগ করা যাবে`
                : `Drag & drop or click to browse (${5 - images.length} remaining)`}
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

        {images.length < 5 && (
          <div className="space-y-1.5">
            <label
              htmlFor="manage-youtube-url"
              className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
            >
              <Play className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
              {lang === 'bn' ? 'YouTube ভিডিও লিংক (ঐচ্ছিক)' : 'YouTube Video URL (Optional)'}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="manage-youtube-url"
                type="url"
                placeholder="https://www.youtube.com/watch?v=..."
                value={youtubeInput}
                onChange={(e) => {
                  setYoutubeInput(e.target.value);
                  if (youtubeError) setYoutubeError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddYouTubeVideo();
                  }
                }}
                className="min-h-[38px] w-full flex-1 rounded border border-border bg-input px-3 text-xs text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddYouTubeVideo}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded bg-brand-primary px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-secondary"
              >
                {lang === 'bn' ? 'যোগ করুন' : 'Add'}
              </button>
            </div>
            {youtubeError && (
              <p className="text-[11px] font-medium text-danger">{youtubeError}</p>
            )}
          </div>
        )}
      </section>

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
            {status === 'approved'
              ? lang === 'bn'
                ? 'আপনার বর্তমান অনুমোদিত পণ্যটি লাইভ থাকবে এবং নতুন পরিবর্তন অ্যাডমিন অনুমোদনের জন্য পাঠানো হবে।'
                : 'Your current approved listing stays live while edits await admin approval.'
              : lang === 'bn'
              ? 'সংরক্ষণ করলে পুনরায় অ্যাডমিন অনুমোদনের জন্য পাঠানো হবে।'
              : 'Saving sends edits back to admin approval.'}
          </p>

          {expiryInfo && (
            <div className="rounded border border-amber-300/80 bg-amber-50/90 px-3 py-2.5 text-xs text-amber-950">
              <div className="flex items-center gap-1.5 font-bold">
                <Clock className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  {lang === 'bn' ? 'স্বয়ংক্রিয় মুছে যাওয়ার সময়সীমা' : 'Auto-Delete Time Limit'}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-amber-900">
                {expiryInfo.expired
                  ? lang === 'bn'
                    ? 'এই বিজ্ঞাপনের ২ মাসের মেয়াদ শেষ হয়েছে।'
                    : 'The 2-month listing duration has expired.'
                  : lang === 'bn'
                  ? `বাকি আছে: ${new Intl.NumberFormat('bn-BD').format(expiryInfo.days)} দিন ${new Intl.NumberFormat('bn-BD').format(expiryInfo.hours)} ঘণ্টা (শেষ: ${expiryInfo.formattedDate})`
                  : `${expiryInfo.days} day${expiryInfo.days === 1 ? '' : 's'} ${expiryInfo.hours} hr${expiryInfo.hours === 1 ? '' : 's'} left (expires ${expiryInfo.formattedDate})`}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 pt-1">
            <button
              type="button"
              disabled={Boolean(actionLoading)}
              onClick={() => onToggleStock(isOutOfStock ? 'in_stock' : 'out_of_stock')}
              className={`inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded border px-3 text-xs font-bold transition-colors disabled:opacity-50 ${
                isOutOfStock
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'border-border bg-input text-ink-primary hover:border-brand-primary hover:bg-surface-warm'
              }`}
            >
              {actionLoading === 'stock' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : isOutOfStock ? (
                <PackageCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <PackageX className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
              )}
              {isOutOfStock
                ? lang === 'bn'
                  ? 'পুনরায় স্টকে আনুন'
                  : 'Undo Stock Out'
                : lang === 'bn'
                ? 'স্টক শেষ করুন'
                : 'Mark Stock Out'}
            </button>

            {status === 'approved' && (
              <button
                type="button"
                disabled={Boolean(actionLoading) || Boolean(pendingRenewal)}
                onClick={onRequestRenew}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded border border-blue-300 bg-blue-50 px-3 text-xs font-bold text-blue-900 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {actionLoading === 'renew' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {pendingRenewal
                  ? lang === 'bn'
                    ? 'নবায়নের অনুরোধ অপেক্ষমাণ'
                    : 'Renewal Pending Approval'
                  : lang === 'bn'
                  ? 'বিজ্ঞাপন নবায়ন করুন'
                  : 'Renew Listing'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            {status !== 'archived' && (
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
                status === 'archived' ? 'col-span-2' : ''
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
  );
}
