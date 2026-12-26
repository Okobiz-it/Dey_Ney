'use client';

import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { portalFetch, resolveAssetUrl } from '@/lib/api';

interface BannerItem {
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

export function AdminBannersClient() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [subtitleBn, setSubtitleBn] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const unsavedImgRef = useRef<Set<string>>(new Set());

  const bannersQuery = useQuery({
    queryKey: ['admin-banners'],
    queryFn: () => portalFetch<BannerItem[]>('/analytics/promotions/all').then((r) => r.data || []),
  });

  const banners = (bannersQuery.data || []).filter((b) => b.placement === 'hero');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSubtitle('');
    setTitleBn('');
    setSubtitleBn('');
    setImageUrl('');
    setIsActive(true);
  };

  const openCreateModal = () => {
    resetForm();
    setErr(null);
    setMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (banner: BannerItem) => {
    setEditingId(banner._id);
    setTitle(banner.title || '');
    setSubtitle(banner.subtitle || '');
    setTitleBn(banner.titleBn || '');
    setSubtitleBn(banner.subtitleBn || '');
    setImageUrl(banner.imageUrl || '');
    setIsActive(Boolean(banner.isActive));
    setErr(null);
    setMsg(null);
    setModalOpen(true);
  };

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

  const applyNewOrder = async (orderedIds: string[]) => {
    setReordering(true);
    setErr(null);
    setMsg(null);
    try {
      await portalFetch('/analytics/promotions/reorder', {
        method: 'PUT',
        body: JSON.stringify({ orderedIds }),
      });
      setMsg('Banner order updated.');
      void qc.invalidateQueries({ queryKey: ['admin-banners'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setReordering(false);
    }
  };

  const moveBanner = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= banners.length || fromIdx === toIdx) return;
    const next = [...banners];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    void applyNewOrder(next.map((b) => b._id));
  };

  const handleOrderSelect = (fromIdx: number, targetPosition: number) => {
    const clampedIdx = Math.max(0, Math.min(banners.length - 1, targetPosition - 1));
    if (clampedIdx === fromIdx) return;
    moveBanner(fromIdx, clampedIdx);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || saving || uploading) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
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
      if (editingId) {
        await portalFetch(`/analytics/promotions/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMsg('Banner updated successfully.');
      } else {
        await portalFetch('/analytics/promotions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg('Banner created successfully.');
      }
      unsavedImgRef.current.clear();
      setModalOpen(false);
      resetForm();
      void qc.invalidateQueries({ queryKey: ['admin-banners'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleBannerActive = async (banner: BannerItem) => {
    setErr(null);
    try {
      await portalFetch(`/analytics/promotions/${banner._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !banner.isActive }),
      });
      void qc.invalidateQueries({ queryKey: ['admin-banners'] });
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setErr(null);
    try {
      await portalFetch(`/analytics/promotions/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      setMsg('Banner deleted successfully.');
      void qc.invalidateQueries({ queryKey: ['admin-banners'] });
    } catch (error) {
      setDeleteId(null);
      setErr((error as Error).message);
    }
  };

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3.5 shadow-sm sm:px-6 sm:py-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-primary">
              <ImageIcon className="h-5 w-5 text-brand-primary" />
              Homepage Banners
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Manage full-bleed hero banners in English, Bangla, or both. Each banner always keeps a unique display order.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-lg border border-border bg-background px-3 py-1.5 font-semibold text-ink-primary">
              {banners.length}/5 Banners
            </span>
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-brand-primary">
              {banners.filter((b) => b.isActive).length} Active
            </span>
            <button
              type="button"
              disabled={banners.length >= 5}
              onClick={openCreateModal}
              title={banners.length >= 5 ? 'Maximum 5 banners reached' : 'Create Banner'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Banner
            </button>
          </div>
        </div>

        {msg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900">
            <span>{msg}</span>
            <button
              type="button"
              onClick={() => setMsg(null)}
              aria-label="Close message"
              className="rounded p-0.5 hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {err && !modalOpen && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
            <span>{err}</span>
            <button
              type="button"
              onClick={() => setErr(null)}
              aria-label="Close error"
              className="rounded p-0.5 hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {bannersQuery.isLoading ? (
          <div className="space-y-3">
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
          </div>
        ) : banners.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-12 text-center shadow-sm">
            <ImageIcon className="mx-auto h-10 w-10 text-ink-secondary/60" />
            <h2 className="mt-3 text-sm font-bold text-ink-primary">No hero banners yet</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Create your first banner to display a stretched background image with heading and subheading on the homepage.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-secondary"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Banner
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {banners.map((banner, idx) => {
              const displayTitle = banner.title?.trim() || banner.titleBn?.trim() || '';
              const displaySub = banner.subtitle?.trim() || banner.subtitleBn?.trim() || '';
              const hasEn = Boolean(banner.title?.trim() && banner.subtitle?.trim());
              const hasBn = Boolean(banner.titleBn?.trim() && banner.subtitleBn?.trim());
              return (
                <div
                  key={banner._id}
                  className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-3.5 shadow-sm transition-colors hover:border-brand-primary/40 sm:p-4 lg:flex-row lg:items-center"
                >
                  {/* Order Controls (strictly unique sequential positions 1..N) */}
                  <div className="flex shrink-0 items-center gap-2 lg:flex-col lg:items-center lg:gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                      Order
                    </span>
                    <div className="flex items-center gap-1">
                      <select
                        aria-label={`Order for ${displayTitle}`}
                        disabled={reordering || banners.length <= 1}
                        value={idx + 1}
                        onChange={(e) => handleOrderSelect(idx, Number(e.target.value))}
                        className="h-8 rounded-md border border-border bg-background px-2 text-xs font-extrabold tabular-nums text-brand-primary focus:border-brand-primary focus:outline-none disabled:opacity-60"
                      >
                        {banners.map((_, posIdx) => (
                          <option key={posIdx} value={posIdx + 1}>
                            #{posIdx + 1}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={reordering || idx === 0}
                        onClick={() => moveBanner(idx, idx - 1)}
                        title="Move up"
                        aria-label="Move banner up"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-ink-primary hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={reordering || idx === banners.length - 1}
                        onClick={() => moveBanner(idx, idx + 1)}
                        title="Move down"
                        aria-label="Move banner down"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-ink-primary hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Mini Full-Bleed Stretched Banner Thumbnail */}
                  <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-lg border border-border bg-[#19191a] sm:w-56">
                    {banner.imageUrl && (
                      <img
                        src={resolveAssetUrl(banner.imageUrl)}
                        alt={displayTitle}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#090a0b]/70 via-[#090a0b]/30 to-transparent" />
                    <div className="absolute left-2 top-2 flex items-center gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm ${
                          banner.isActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-black/60 text-white/90'
                        }`}
                      >
                        {banner.isActive ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                  </div>

                  {/* Banner Text Content */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-extrabold text-ink-primary sm:text-base">
                        {displayTitle}
                      </h3>
                      {hasEn && (
                        <span className="rounded bg-surface-warm px-1.5 py-0.5 text-[10px] font-bold text-ink-primary">
                          EN
                        </span>
                      )}
                      {hasBn && (
                        <span className="rounded bg-surface-warm px-1.5 py-0.5 text-[10px] font-bold text-ink-primary">
                          বাংলা
                        </span>
                      )}
                    </div>
                    {displaySub && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                        {displaySub}
                      </p>
                    )}
                    {hasEn && hasBn && (
                      <p className="truncate text-[11px] font-medium text-ink-secondary/85">
                        বাংলা: {banner.titleBn}
                      </p>
                    )}
                  </div>

                  {/* Row Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs lg:justify-end">
                    <button
                      type="button"
                      onClick={() => openEditModal(banner)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-2 font-semibold text-ink-primary hover:border-brand-primary hover:text-brand-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleBannerActive(banner)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-2 font-semibold text-ink-primary hover:border-brand-primary"
                    >
                      {banner.isActive ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Show
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(banner._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-danger hover:bg-rose-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Banner Modal */}
      {modalOpen && (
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
                {editingId ? 'Edit Banner' : 'Create Banner'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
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
                  onClick={() => {
                    setModalOpen(false);
                    resetForm();
                  }}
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
                  {editingId ? 'Save Changes' : 'Create Banner'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this banner?"
        description="This will remove the banner and delete its uploaded image from storage."
        confirmLabel="Delete"
        tone="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteId(null)}
      />
    </PortalShell>
  );
}
