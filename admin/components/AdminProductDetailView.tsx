'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Trash2,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { formatBdt, formatWaMeNumber, portalFetch } from '@/lib/api';
import {
  computeDiscount,
  SellerExpiryTimer,
  STATUS_BADGE,
} from './product-detail/AdminProductHelpers';
import { AdminProductGalleryAndInfo } from './product-detail/AdminProductGalleryAndInfo';

interface AdminProductDetailViewProps {
  productId: string;
  mode: 'product' | 'approval';
  backHref: string;
  backLabel: string;
}

export function AdminProductDetailView({
  productId,
  mode,
  backHref,
  backLabel,
}: AdminProductDetailViewProps) {
  const router = useRouter();
  const qc = useQueryClient();

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmDecision, setConfirmDecision] = useState<'approve' | 'reject' | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin-moderation-detail', productId],
    enabled: Boolean(productId),
    queryFn: () =>
      portalFetch<{ product: any; logs: any[] }>(`/moderation/${productId}`).then((r) => r.data),
  });

  const product = detailQuery.data?.product;
  const isPendingRevision = Boolean(
    product?.status === 'approved' && product?.hasPendingRevision && product?.pendingRevision
  );
  const isPendingRenewal = Boolean(product?.status === 'approved' && product?.pendingRenewal);
  const needsApprovalDecision = Boolean(
    product?.status === 'pending_review' || isPendingRevision || isPendingRenewal
  );

  useEffect(() => {
    if (!product?._id) return;
    void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
    void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
  }, [product?._id, qc]);

  const decide = async (decision: 'approve' | 'reject' | 'suspend') => {
    if (!productId) return;
    setFeedback(null);
    setBusy(true);
    try {
      await portalFetch(`/moderation/${productId}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          ...(isPendingRevision ? { approveRevision: true } : {}),
          ...(isPendingRenewal ? { approveRenewal: true } : {}),
        }),
      });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-detail', productId] });
      void qc.invalidateQueries({ queryKey: ['admin-products'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      router.push(backHref);
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggleUnlist = async (nextStatus: 'suspended' | 'approved') => {
    if (!productId) return;
    setBusy(true);
    try {
      await portalFetch(`/products/admin/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-detail', productId] });
      void qc.invalidateQueries({ queryKey: ['admin-products'] });
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const deleteProduct = async () => {
    if (!productId) return;
    setBusy(true);
    try {
      await portalFetch(`/products/admin/${productId}`, { method: 'DELETE' });
      void qc.invalidateQueries({ queryKey: ['admin-products'] });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      router.push(backHref);
    } catch (err) {
      setFeedback((err as Error).message);
      setBusy(false);
    }
  };

  useEffect(() => {
    if (mode === 'approval' && product && !needsApprovalDecision) {
      router.replace(`/admin/products/${product._id}`);
    }
  }, [mode, product, needsApprovalDecision, router]);

  const rawDisplay = isPendingRevision && product?.pendingRevision ? product.pendingRevision : product;
  const display =
    rawDisplay && isPendingRenewal
      ? { ...rawDisplay, title: `Review: ${rawDisplay.title}` }
      : rawDisplay;
  const images = display?.images || product?.images || [];
  const activeImg = images[selectedIdx] || images[0];
  const specs = display?.specifications ? Object.entries(display.specifications) : [];

  const isOfficialProduct = product?.ownershipType === 'admin';
  const isFree = display?.listingType === 'donate' || display?.price === 0;
  const discountInfo = computeDiscount(display);
  const sellerName = isOfficialProduct
    ? 'DeyNey Official'
    : product?.sellerInfo?.name || product?.vendorId?.businessName || 'Community Seller';
  const fullLocationText = [
    display?.streetAddress || product?.streetAddress,
    display?.locationDistrict || product?.locationDistrict || 'Dhaka',
    display?.locationDivision || product?.locationDivision,
  ]
    .filter(Boolean)
    .join(', ');

  const listedDate = product?.publishedAt || product?.createdAt;
  const formattedListedDate = listedDate
    ? new Date(listedDate).toLocaleDateString('en-BD', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>

          {product && (
            <div className="flex flex-wrap items-center gap-2">
              {isOfficialProduct && (
                <Link
                  href={`/admin/products/${product._id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-brand-primary hover:bg-emerald-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Official Product
                </Link>
              )}
              <span
                className={`rounded border px-2.5 py-1 text-xs font-bold uppercase ${
                  STATUS_BADGE[product.status] || 'border-border bg-surface-warm text-ink-secondary'
                }`}
              >
                {product.status === 'suspended' ? 'Unlisted' : String(product.status).replace('_', ' ')}
              </span>
            </div>
          )}
        </div>

        {detailQuery.isLoading ? (
          <div className="flex min-h-[260px] items-center justify-center rounded border border-border bg-surface p-10 shadow-sm">
            <LoadingSpinner size="lg" label="Loading product details..." />
          </div>
        ) : !product ? (
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-danger shadow-sm">
            Product not found.
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-12">
            <AdminProductGalleryAndInfo
              product={product}
              display={display}
              images={images}
              activeImg={activeImg}
              selectedIdx={selectedIdx}
              setSelectedIdx={setSelectedIdx}
              specs={specs}
              isFree={isFree}
              isOfficialProduct={isOfficialProduct}
              formattedListedDate={formattedListedDate}
            />

            <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
              <div className="space-y-4 rounded border border-border bg-surface p-5 shadow-sm">
                <div>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <p
                      className={`text-xl font-extrabold tabular-nums sm:text-2xl ${
                        isFree ? 'text-[#343A40]' : 'text-ink-primary'
                      }`}
                    >
                      {isFree
                        ? 'Give for Free'
                        : display.priceType === 'on_request'
                        ? 'Price: Price on request'
                        : `Price: ${formatBdt(discountInfo.finalPrice, 'fixed')}`}
                    </p>
                    {discountInfo.hasDiscount && discountInfo.originalPrice !== null && (
                      <span className="text-sm font-semibold tabular-nums text-ink-secondary/75 line-through">
                        {formatBdt(discountInfo.originalPrice, 'fixed')}
                      </span>
                    )}
                    {discountInfo.hasDiscount && (
                      <span className="self-center rounded bg-[#212529] px-2 py-0.5 text-xs font-extrabold text-[#F8F9FA]">
                        {discountInfo.badgeLabel}
                      </span>
                    )}
                  </div>
                  {isFree && (
                    <p className="mt-1 text-xs text-ink-secondary">Free community giveaway</p>
                  )}
                </div>

                <div className="border-t border-border pt-4">
                  <div className="flex items-center gap-3">
                    {isOfficialProduct ? (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-border bg-surface-warm p-1">
                        <img
                          src="/images/deyney-icon.png"
                          alt="DeyNey"
                          className="h-8 w-8 object-contain"
                        />
                      </span>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-surface-warm p-1">
                        <img
                          src="/images/seller-store-default.webp"
                          alt={sellerName}
                          className="h-8 w-8 object-contain"
                        />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink-primary">{sellerName}</p>
                      {fullLocationText && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-secondary">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-primary" aria-hidden="true" />
                          <span className="truncate">{fullLocationText}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {product.sellerInfo && (
                    <div className="mt-3 space-y-1.5 text-xs">
                      {product.sellerInfo.mobile && (
                        <a
                          href={`tel:${product.sellerInfo.mobile}`}
                          className="flex items-center gap-2 rounded border border-border bg-surface-warm px-3 py-1.5 font-semibold text-ink-primary hover:border-brand-primary"
                        >
                          <Phone className="h-3.5 w-3.5 text-brand-primary" />
                          {product.sellerInfo.mobile}
                        </a>
                      )}
                      {product.sellerInfo.whatsapp && (
                        <a
                          href={`https://wa.me/${formatWaMeNumber(product.sellerInfo.whatsapp)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp: {product.sellerInfo.whatsapp}
                        </a>
                      )}
                      {product.sellerInfo.email && (
                        <a
                          href={`mailto:${product.sellerInfo.email}`}
                          className="flex items-center gap-2 rounded border border-border bg-background px-3 py-1.5 text-ink-secondary hover:text-ink-primary"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          {product.sellerInfo.email}
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {feedback && (
                  <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-800">{feedback}</div>
                )}

                <div className="space-y-3 border-t border-border pt-4">
                  {needsApprovalDecision ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDecision('approve')}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded bg-brand-primary text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                        {isPendingRenewal
                          ? 'Approve Renewal (+2 Mo)'
                          : isPendingRevision
                          ? 'Approve Revision'
                          : 'Approve Listing'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDecision('reject')}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded border border-rose-200 bg-rose-50 text-xs font-bold text-danger transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                        {isPendingRenewal
                          ? 'Decline Renewal'
                          : isPendingRevision
                          ? 'Reject Revision'
                          : 'Reject Listing'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {mode === 'product' && (
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded border border-border bg-background px-2 py-2">
                            <p className="text-[10px] font-semibold uppercase text-ink-secondary">Views</p>
                            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-ink-primary">
                              {product.viewCount ?? 0}
                            </p>
                          </div>
                          <div className="rounded border border-border bg-background px-2 py-2">
                            <p className="text-[10px] font-semibold uppercase text-ink-secondary">Inquiries</p>
                            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-ink-primary">
                              {product.inquiryCount ?? 0}
                            </p>
                          </div>
                          <div className="rounded border border-border bg-background px-2 py-2">
                            <p className="text-[10px] font-semibold uppercase text-ink-secondary">Chats</p>
                            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-ink-primary">
                              {product.chatCount ?? 0}
                            </p>
                          </div>
                        </div>
                      )}

                      {product.status !== 'suspended' ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void toggleUnlist('suspended')}
                          className="flex min-h-[40px] w-full items-center justify-center rounded border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 hover:bg-amber-100"
                        >
                          Unlist Product
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void toggleUnlist('approved')}
                          className="flex min-h-[40px] w-full items-center justify-center rounded bg-brand-primary text-xs font-bold text-white hover:bg-brand-secondary"
                        >
                          Restore &amp; Publish
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded border border-rose-200 bg-rose-50 text-xs font-bold text-danger hover:bg-rose-600 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Product Permanently
                      </button>
                    </div>
                  )}

                  <SellerExpiryTimer product={product} />
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDecision)}
        title={
          isPendingRenewal
            ? confirmDecision === 'approve'
              ? 'Approve renewal for 2 more months?'
              : 'Decline renewal request?'
            : confirmDecision === 'approve'
            ? 'Approve this listing?'
            : 'Reject this listing?'
        }
        description={
          isPendingRenewal
            ? confirmDecision === 'approve'
              ? `"${display?.title || 'This listing'}" will stay live on the marketplace for the next 2 months.`
              : `Renewal for "${display?.title || 'This listing'}" will be declined. It will remain active until its original 2-month limit expires.`
            : confirmDecision === 'approve'
            ? `"${display?.title || 'This listing'}" will be published live on the marketplace.`
            : isPendingRevision
            ? `Pending edits for "${display?.title || 'This listing'}" will be rejected. The live version remains unchanged.`
            : `"${display?.title || 'This listing'}" and its uploaded images will be permanently deleted.`
        }
        confirmLabel="Yes"
        cancelLabel="No"
        tone={confirmDecision === 'approve' ? 'primary' : 'danger'}
        busy={busy}
        onCancel={() => {
          if (!busy) setConfirmDecision(null);
        }}
        onConfirm={() => {
          const decision = confirmDecision;
          setConfirmDecision(null);
          if (decision) void decide(decision);
        }}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Permanently delete this product?"
        description="This permanently removes the listing, its moderation history, and all uploaded images from storage. This action cannot be undone."
        confirmLabel="Delete Permanently"
        tone="danger"
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          void deleteProduct();
        }}
      />
    </PortalShell>
  );
}
