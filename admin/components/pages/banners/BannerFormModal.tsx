'use client';

import { useRef, useState } from 'react';
import { Image as ImageIcon, ImagePlus, Loader2, X } from 'lucide-react';
import { portalFetch, resolveAssetUrl } from '@/lib/api';

export interface BannerItem {
  _id: string;
  title?: string;
  titleBn?: string;
  subtitle?: string;
  subtitleBn?: string;
  imageUrl?: string;
  placement: 'hero' | 'mid_banner' | 'sidebar';
  displayOrder: number;
  isActive: boolean;
  createdAt?: string;
}

export function BannerFormModal({
  editingBanner,
  onClose,
  onSaved,
}: {
  editingBanner: BannerItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState(editingBanner?.title || '');
  const [subtitle, setSubtitle] = useState(editingBanner?.subtitle || '');
  const [titleBn, setTitleBn] = useState(editingBanner?.titleBn || '');
  const [subtitleBn, setSubtitleBn] = useState(editingBanner?.subtitleBn || '');
  const [imageUrl, setImageUrl] = useState(editingBanner?.imageUrl || '');
  const [isActive, setIsActive] = useState(editingBanner ? Boolean(editingBanner.isActive) : true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const unsavedImgRef = useRef<Set<string>>(new Set());

  const hasEnglishPair = title.trim().length >= 2 && subtitle.trim().length >= 2;
  const hasBanglaPair = titleBn.trim().length >= 2 && subtitleBn.trim().length >= 2;
  const isFormValid = imageUrl.trim().length > 0 && (hasEnglishPair || hasBanglaPair);

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setErr(null);
    const prevUrl = imageUrl;
    try {
      const fd = new FormData();
      fd.append('images', file);
      const res = await portalFetch<{ url: string }[]>('/uploads/images', {
        method: 'POST',
        body: fd,
      });
      const nextUrl = res.data?.[0]?.url;
      if (nextUrl) {
        unsavedImgRef.current.add(nextUrl);
        setImageUrl(nextUrl);
        if (prevUrl && prevUrl !== nextUrl && unsavedImgRef.current.has(prevUrl)) {
          unsavedImgRef.current.delete(prevUrl);
          void portalFetch('/uploads/images', {
            method: 'DELETE',
            body: JSON.stringify({ key: prevUrl }),
          }).catch(() => undefined);
        }
      }
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || saving || uploading) return;
    setSaving(true);
    setErr(null);
    const payload = {
      title: title.trim(),
      subtitle: subtitle.trim(),
      titleBn: titleBn.trim(),
      subtitleBn: subtitleBn.trim(),
      imageUrl: imageUrl.trim(),
      placement: 'hero' as const,
      isActive,
      targetUrl: '/',
    };

    try {
      if (editingBanner) {
        await portalFetch(`/analytics/promotions/${editingBanner._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        unsavedImgRef.current.clear();
        onSaved('Banner updated successfully.');
      } else {
        await portalFetch('/analytics/promotions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        unsavedImgRef.current.clear();
        onSaved('Banner created successfully.');
      }
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
            <ImageIcon className="h-4 w-4 text-brand-primary" />
            {editingBanner ? 'Edit Banner' : 'Create Banner'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-ink-secondary hover:bg-surface-warm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {err && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
            {err}
          </p>
        )}

        {/* Required Image Upload + Live Stretched Preview */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-ink-primary">
            Banner Image * (3:1 Ratio · 1920×640px)
          </label>
          {imageUrl ? (
            <div className="relative h-40 w-full overflow-hidden rounded-xl border border-border bg-[#19191a]">
              <img
                src={resolveAssetUrl(imageUrl)}
                alt="Banner preview"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#090a0b]/80 via-[#090a0b]/50 to-transparent" />
              <div className="relative z-10 flex h-full flex-col justify-center p-4 text-white">
                <p className="line-clamp-2 whitespace-pre-line text-base font-extrabold leading-tight">
                  {title.trim() || titleBn.trim() || 'Your Heading Preview'}
                </p>
                <p className="mt-1 line-clamp-2 max-w-sm whitespace-pre-line text-[11px] text-white/85">
                  {subtitle.trim() ||
                    subtitleBn.trim() ||
                    'Your subheading text will appear right over this stretched image.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => {
                  const prev = imageUrl;
                  setImageUrl('');
                  if (prev && unsavedImgRef.current.has(prev)) {
                    unsavedImgRef.current.delete(prev);
                    void portalFetch('/uploads/images', {
                      method: 'DELETE',
                      body: JSON.stringify({ key: prev }),
                    }).catch(() => undefined);
                  }
                }}
                className="absolute right-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-danger text-white shadow hover:bg-rose-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-primary/40 bg-background px-4 py-8 text-center transition-colors hover:border-brand-primary hover:bg-emerald-50/40">
              {uploading ? (
                <Loader2 className="h-7 w-7 animate-spin text-brand-primary" />
              ) : (
                <ImagePlus className="h-7 w-7 text-brand-primary" />
              )}
              <span className="text-xs font-bold text-ink-primary">
                {uploading ? 'Uploading image...' : 'Click to upload banner image'}
              </span>
              <span className="text-[11px] text-ink-secondary">
                JPEG, PNG, or WebP — 1920×640px (3:1 ratio)
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                className="hidden"
                onChange={(e) => {
                  void handleUploadImage(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              English Version
            </p>
            <div>
              <label htmlFor="banner-heading-en" className="block text-xs font-semibold text-ink-primary">
                Heading
              </label>
              <textarea
                id="banner-heading-en"
                rows={2}
                maxLength={160}
                placeholder="e.g. Buy. Sell. Share. Care."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface p-2.5 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="banner-subheading-en" className="block text-xs font-semibold text-ink-primary">
                Subheading
              </label>
              <textarea
                id="banner-subheading-en"
                maxLength={300}
                rows={3}
                placeholder="e.g. Discover verified products and great deals across 64 districts."
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface p-2.5 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              বাংলা সংস্করণ (Bangla Version)
            </p>
            <div>
              <label htmlFor="banner-heading-bn" className="block text-xs font-semibold text-ink-primary">
                শিরোনাম (Heading)
              </label>
              <textarea
                id="banner-heading-bn"
                rows={2}
                maxLength={160}
                placeholder="যেমন: কিনুন। বেচুন। শেয়ার করুন।"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface p-2.5 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="banner-subheading-bn" className="block text-xs font-semibold text-ink-primary">
                উপ-শিরোনাম (Subheading)
              </label>
              <textarea
                id="banner-subheading-bn"
                maxLength={300}
                rows={3}
                placeholder="যেমন: সারা দেশের ৬৪ জেলায় যাচাইকৃত পণ্য ও সেরা ডিল খুঁজে নিন।"
                value={subtitleBn}
                onChange={(e) => setSubtitleBn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface p-2.5 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-ink-primary">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-brand-primary"
            />
            Active on Homepage
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-bold text-ink-primary hover:bg-surface-warm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid || saving || uploading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingBanner ? 'Save Changes' : 'Create Banner'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
