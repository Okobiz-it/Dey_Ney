'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { portalFetch, resolveAssetUrl } from '@/lib/api';
import { BannerFormModal, BannerItem } from './banners/BannerFormModal';

export function AdminBannersClient() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerItem | null>(null);
  const [reordering, setReordering] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const bannersQuery = useQuery({
    queryKey: ['admin-banners'],
    queryFn: () => portalFetch<BannerItem[]>('/analytics/promotions/all').then((r) => r.data || []),
  });

  const banners = (bannersQuery.data || []).filter((b) => b.placement === 'hero');

  const openCreateModal = () => {
    setEditingBanner(null);
    setErr(null);
    setMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (banner: BannerItem) => {
    setEditingBanner(banner);
    setErr(null);
    setMsg(null);
    setModalOpen(true);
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
          <div className="flex min-h-[240px] items-center justify-center rounded-xl border border-border bg-surface p-10 shadow-sm">
            <LoadingSpinner size="lg" label="Loading banners..." />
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

      {modalOpen && (
        <BannerFormModal
          key={editingBanner?._id || 'new'}
          editingBanner={editingBanner}
          onClose={() => {
            setModalOpen(false);
            setEditingBanner(null);
          }}
          onSaved={(message) => {
            setModalOpen(false);
            setEditingBanner(null);
            setMsg(message);
            void qc.invalidateQueries({ queryKey: ['admin-banners'] });
          }}
        />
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
