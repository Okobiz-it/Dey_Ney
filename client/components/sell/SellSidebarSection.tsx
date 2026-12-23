'use client';

import { useState } from 'react';
import { Eye, EyeOff, GripVertical, ImagePlus, KeyRound, Loader2, Play, Trash2 } from 'lucide-react';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { extractYouTubeVideoId, getYouTubeThumbUrl, getYouTubeWatchUrl } from '@/lib/youtube';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { ProductImageItem } from '@/types/marketplace';

export function SellSidebarSection(props: {
  listingType: 'sell' | 'donate';
  setListingType: (v: 'sell' | 'donate') => void;
  price: string;
  setPrice: (v: string) => void;
  priceOnRequest: boolean;
  setPriceOnRequest: (v: boolean) => void;
  discountType: 'percent' | 'fixed';
  setDiscountType: (v: 'percent' | 'fixed') => void;
  discountValue: string;
  setDiscountValue: (v: string) => void;
  deliveryAvailable: boolean;
  setDeliveryAvailable: (v: boolean) => void;
  hasWarranty: boolean;
  setHasWarranty: (v: boolean) => void;
  warrantyDays: string;
  setWarrantyDays: (v: string) => void;
  images: ProductImageItem[];
  setImages: React.Dispatch<React.SetStateAction<ProductImageItem[]>>;
  draggedImgIdx: number | null;
  setDraggedImgIdx: (v: number | null) => void;
  dragOverImgIdx: number | null;
  setDragOverImgIdx: (v: number | null) => void;
  uploading: boolean;
  handleImageUpload: (files: FileList | null) => Promise<void>;
  managePassword: string;
  setManagePassword: (v: string) => void;
  onPreview: () => void;
  submitting: boolean;
  deviceLimitReached: boolean;
}) {
  const {
    listingType,
    setListingType,
    price,
    setPrice,
    priceOnRequest,
    setPriceOnRequest,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    deliveryAvailable,
    setDeliveryAvailable,
    hasWarranty,
    setHasWarranty,
    warrantyDays,
    setWarrantyDays,
    images,
    setImages,
    draggedImgIdx,
    setDraggedImgIdx,
    dragOverImgIdx,
    setDragOverImgIdx,
    uploading,
    handleImageUpload,
    managePassword,
    setManagePassword,
    onPreview,
    submitting,
    deviceLimitReached,
  } = props;
  const { lang, t } = useLanguage();
  const [showPassword, setShowPassword] = useState(false);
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
        <div className="space-y-6 lg:col-span-4">
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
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
                buttonClassName="min-h-[40px] bg-input text-sm"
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
                    className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60 focus:border-brand-primary focus:outline-none"
                  />
                  {!priceOnRequest && price !== '' && Number(price) === 0 && (
                    <p className="mt-1 text-[11px] font-medium text-ink-secondary">
                      {lang === 'bn'
                        ? 'দাম ০ দিলে পণ্যটি "ফ্রি দিন" তালিকায় যুক্ত হবে।'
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
                      {lang === 'bn' ? 'ছাড় / ডিসকাউন্ট (ঐচ্ছিক)' : 'Discount (Optional)'}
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
                        className="min-h-[40px] w-full flex-1 rounded border border-border bg-input px-3 text-sm focus:border-brand-primary focus:outline-none"
                      />
                      <ScrollableSelect
                        ariaLabel="Discount type"
                        value={discountType}
                        onValueChange={(val) => setDiscountType(val as 'percent' | 'fixed')}
                        className="w-28 shrink-0 sm:w-32"
                        buttonClassName="min-h-[40px] bg-input text-xs font-semibold"
                        options={[
                          { value: 'percent', label: lang === 'bn' ? '% (শতাংশ)' : '% Percent' },
                          { value: 'fixed', label: lang === 'bn' ? '৳ (টাকা)' : '৳ Fixed Taka' },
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
                    className="min-h-[36px] w-24 rounded border border-border bg-input px-2.5 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <span className="text-xs font-medium text-ink-secondary">
                    {lang === 'bn' ? 'দিন' : 'days'}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Section 3: Product Images & Videos */}
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-sm font-bold text-ink-primary">{t.sell.step3}</h2>
              <span className="text-xs font-semibold text-ink-secondary">{images.length}/5</span>
            </div>

            {images.length > 0 && (
              <div className="space-y-2">
                {images.length > 1 && (
                  <p className="text-[11px] font-medium text-ink-secondary">
                    {lang === 'bn'
                      ? 'ছবি বা ভিডিও টেনে সামনে-পেছনে সাজাতে পারবেন'
                      : 'Drag images or videos to reorder how they appear on the product page.'}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-2.5">
                  {images.map((img, i) => {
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
                        className={`relative cursor-grab overflow-hidden rounded border bg-input p-1.5 transition-all active:cursor-grabbing ${
                          dragOverImgIdx === i && draggedImgIdx !== i
                            ? 'border-brand-primary ring-2 ring-brand-primary/30'
                            : draggedImgIdx === i
                            ? 'border-brand-primary opacity-50'
                            : 'border-border'
                        }`}
                      >
                        <span
                          title={lang === 'bn' ? 'টেনে সাজান' : 'Drag to reorder'}
                          className="absolute left-2.5 top-2.5 z-10 rounded bg-black/55 p-0.5 text-white backdrop-blur-sm"
                        >
                          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <div className="relative">
                          <img
                            src={thumbSrc}
                            alt={isVideo ? 'YouTube video' : `Upload ${i + 1}`}
                            draggable={false}
                            className="aspect-square w-full rounded object-cover"
                          />
                          {isVideo && (
                            <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded bg-black/25">
                              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-white shadow">
                                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              </span>
                            </span>
                          )}
                        </div>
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
                                ? 'মূল'
                                : 'Main'
                              : lang === 'bn'
                              ? 'মূল করুন'
                              : 'Set Main'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const removed = images[i];
                              const removedIsVideo =
                                removed?.type === 'video' || Boolean(extractYouTubeVideoId(removed?.url));
                              setImages((prev) => {
                                const next = prev.filter((_, idx) => idx !== i);
                                if (next.length > 0 && !next.some((item) => item.isMain)) {
                                  next[0] = { ...next[0], isMain: true };
                                }
                                return next;
                              });
                              if (!removedIsVideo) {
                                const deleteKey = removed?.key || removed?.url;
                                if (deleteKey) {
                                  void apiFetch('/uploads/public-images', {
                                    method: 'DELETE',
                                    body: JSON.stringify({ key: deleteKey }),
                                  }).catch(() => undefined);
                                }
                              }
                            }}
                            aria-label={isVideo ? 'Remove video' : 'Remove image'}
                            className="rounded p-1 text-danger hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {images.length < 5 && (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!uploading && e.dataTransfer.files?.length) {
                    void handleImageUpload(e.dataTransfer.files);
                  }
                }}
                className={`group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-[#989a9e] bg-input px-4 text-center transition-colors hover:border-brand-primary hover:bg-surface-warm/70 ${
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
                  disabled={uploading || images.length >= 5}
                  onChange={(e) => {
                    const files = e.target.files;
                    void handleImageUpload(files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            )}

            {images.length < 5 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="sell-youtube-url"
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
                >
                  <Play className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                  {lang === 'bn' ? 'YouTube ভিডিও লিংক (ঐচ্ছিক)' : 'YouTube Video URL (Optional)'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="sell-youtube-url"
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

            <div className="space-y-1.5 border-t border-border pt-3">
              <label
                htmlFor="sell-manage-password"
                className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
              >
                <KeyRound className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                {lang === 'bn' ? 'পণ্য পাসওয়ার্ড *' : 'Product Password *'}
              </label>
              <div className="relative">
                <input
                  id="sell-manage-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  maxLength={100}
                  autoComplete="new-password"
                  placeholder={lang === 'bn' ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন' : 'Min 4 characters'}
                  value={managePassword}
                  onChange={(e) => setManagePassword(e.target.value)}
                  className="min-h-[40px] w-full rounded border border-border bg-input pl-3 pr-10 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-secondary hover:text-ink-primary"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] leading-snug text-ink-secondary">
                {lang === 'bn'
                  ? 'পরবর্তীতে প্রোডাক্ট আইডি ও এই পাসওয়ার্ড দিয়ে আপনার পণ্য সম্পাদনা, আনলিস্ট বা মুছে ফেলতে পারবেন।'
                  : 'Use your generated Product ID and this password later to edit, unlist, or delete this listing.'}
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onPreview}
                disabled={uploading}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded border border-[#989a9e] bg-input px-6 text-sm font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm disabled:opacity-50"
              >
                <Eye className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                {lang === 'bn' ? 'লাইভ প্রিভিউ দেখুন' : 'Live Preview'}
              </button>

              <button
                type="submit"
                disabled={submitting || uploading || deviceLimitReached}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded bg-brand-primary px-6 text-sm font-bold text-white shadow hover:bg-brand-secondary disabled:opacity-50"
              >
                {submitting ? t.sell.submitting : t.sell.submitBtn}
              </button>
            </div>
          </section>
        </div>
  );
}
