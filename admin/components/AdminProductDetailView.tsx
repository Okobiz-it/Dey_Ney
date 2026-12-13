'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { formatBdt, formatWaMeNumber, portalFetch, resolveAssetUrl } from '@/lib/api';

const STATUS_BADGE: Record<string, string> = {
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  pending_review: 'border-amber-200 bg-amber-50 text-amber-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
  suspended: 'border-rose-200 bg-rose-50 text-rose-800',
  draft: 'border-border bg-surface-warm text-ink-secondary',
  archived: 'border-border bg-surface-warm text-ink-secondary',
};

function computeDiscount(product: any): {
  hasDiscount: boolean;
  finalPrice: number | null;
  originalPrice: number | null;
  badgeLabel: string;
} {
  const price = product?.price;
  if (price === null || price === undefined || price <= 0) {
    return { hasDiscount: false, finalPrice: price ?? null, originalPrice: null, badgeLabel: '' };
  }
  if (product.discountType === 'fixed' && Number(product.discountValue) > 0) {
    const off = Number(product.discountValue);
    const finalPrice = Math.max(0, Math.round(price - off));
    return {
      hasDiscount: finalPrice < price,
      finalPrice,
      originalPrice: price,
      badgeLabel: `-৳${new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 }).format(off)}`,
    };
  }
  const pct =
    Number(product.discountPercent) > 0
      ? Number(product.discountPercent)
      : product.discountType !== 'fixed' && Number(product.discountValue) > 0
      ? Number(product.discountValue)
      : 0;
  if (pct > 0) {
    const finalPrice = Math.max(0, Math.round(price - (price * pct) / 100));
    return {
      hasDiscount: finalPrice < price,
      finalPrice,
      originalPrice: price,
      badgeLabel: `-${pct}%`,
    };
  }
  return { hasDiscount: false, finalPrice: price, originalPrice: null, badgeLabel: '' };
}

function computeTargetExpiry(product: any): Date | null {
  if (product.expiresAt) {
    const d = new Date(product.expiresAt);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (product.ownershipType !== 'admin' && product.status === 'approved') {
    const base = new Date(product.approvedAt || product.publishedAt || product.createdAt);
    if (Number.isNaN(base.getTime())) return null;
    const fallback = new Date(base);
    fallback.setMonth(fallback.getMonth() + 2);
    return fallback;
  }
  return null;
}

function SellerExpiryTimer({ product }: { product: any }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (product.ownershipType === 'admin') {
    return (
      <p className="flex items-center gap-2 rounded bg-surface-warm p-2.5 text-xs text-ink-secondary">
        <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
        <span>Official DeyNey listing (no auto-expiry)</span>
      </p>
    );
  }

  const targetDate = computeTargetExpiry(product);
  if (!targetDate) {
    return (
      <p className="flex items-center gap-2 rounded bg-surface-warm p-2.5 text-xs text-ink-secondary">
        <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
        <span>Auto-expires 2 months after approval</span>
      </p>
    );
  }

  const diffMs = targetDate.getTime() - nowMs;
  if (diffMs <= 0) {
    return (
      <div className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
        <Clock className="h-4 w-4 shrink-0" />
        <div>
          <p className="font-bold">Expired</p>
          <p className="text-[11px]">Expired on {targetDate.toLocaleDateString('en-BD')}</p>
        </div>
      </div>
    );
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  return (
    <div className="flex items-start gap-2 rounded border border-border bg-surface-warm p-2.5 text-xs text-ink-secondary">
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
      <div className="min-w-0 space-y-0.5">
        <p className="font-semibold text-ink-primary">
          Auto-expires in{' '}
          <span className="font-bold tabular-nums text-brand-primary">
            {days}d {hours}h {minutes}m
          </span>
        </p>
        <p className="text-[11px] text-ink-secondary">
          Auto-expires 2 months after approval ({targetDate.toLocaleDateString('en-BD')})
        </p>
      </div>
    </div>
  );
}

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
  const needsApprovalDecision = Boolean(product?.status === 'pending_review' || isPendingRevision);

  // Sync sidebar unread count & remove "New" badge once the admin opens this listing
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

  const display = isPendingRevision && product?.pendingRevision ? product.pendingRevision : product;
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
        {/* Top Bar */}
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
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary shadow-sm">
            Loading product details...
          </div>
        ) : !product ? (
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-danger shadow-sm">
            Product not found.
          </div>
        ) : (
          /* Main 2-Column Client-Style Showcase (Left: Gallery + Details, Right: Sticky Price/Store/Actions) */
          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* LEFT COLUMN (8 cols) */}
            <div className="space-y-5 lg:col-span-8">
              {/* Gallery Card (Matches Client ProductDetailClient) */}
              <div className="rounded border border-border bg-surface p-3 shadow-sm">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded bg-surface-warm">
                  {activeImg ? (
                    <>
                      <img
                        src={resolveAssetUrl(activeImg.url)}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
                      />
                      <img
                        src={resolveAssetUrl(activeImg.url)}
                        alt={activeImg.alt || display.title}
                        className="relative z-10 h-full w-full object-contain"
                      />
                    </>
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-ink-secondary">
                      No image uploaded
                    </div>
                  )}

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous image"
                        onClick={() => setSelectedIdx((i) => (i - 1 + images.length) % images.length)}
                        className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next image"
                        onClick={() => setSelectedIdx((i) => (i + 1) % images.length)}
                        className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </>
                  )}

                  {images.length > 0 && (
                    <span className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                      <Camera className="h-3.5 w-3.5" />
                      {selectedIdx + 1}/{images.length}
                    </span>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {images.map((img: any, idx: number) => (
                      <button
                        key={`${img.url}-${idx}`}
                        type="button"
                        onClick={() => setSelectedIdx(idx)}
                        className={`h-16 w-20 shrink-0 overflow-hidden rounded border-2 transition-opacity ${
                          idx === selectedIdx
                            ? 'border-brand-primary opacity-100'
                            : 'border-border opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={resolveAssetUrl(img.variants?.thumb || img.url)}
                          alt={`Thumbnail ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Details, Specs & Description Card (Matches Client ProductDetailClient) */}
              <div className="space-y-5 rounded border border-border bg-surface p-6 shadow-sm">
                <div>
                  {(isFree || isOfficialProduct) && (
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      {isFree && (
                        <span
                          title="CSR · Give for Free"
                          className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm"
                        >
                          <img
                            src="/images/csr-badge.webp"
                            alt="CSR Give for Free"
                            className="h-5 w-auto object-contain"
                          />
                        </span>
                      )}
                      {isOfficialProduct && display?.priceType !== 'on_request' && (
                        <span
                          title="DeyNey Official Product"
                          className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm"
                        >
                          <img
                            src="/images/dnm-badge.png"
                            alt="DeyNey Official"
                            className="h-5 w-auto object-contain"
                          />
                        </span>
                      )}
                    </div>
                  )}

                  {(product.categoryId?.name || product.subcategoryId?.name) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-brand-primary">
                      {product.categoryId?.name && <span>{product.categoryId.name}</span>}
                      {product.subcategoryId?.name && (
                        <>
                          <span className="text-ink-secondary">/</span>
                          <span>{product.subcategoryId.name}</span>
                        </>
                      )}
                    </div>
                  )}

                  <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-ink-primary sm:text-2xl">
                    {display.title}
                  </h1>

                  {formattedListedDate && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                        Listed on: {formattedListedDate}
                      </span>
                    </div>
                  )}
                </div>

                {display.shortDescription &&
                  display.shortDescription.trim() !== String(display.description || '').trim() && (
                    <p className="rounded border border-border bg-surface-warm/60 px-4 py-3 text-sm font-medium text-ink-primary">
                      {display.shortDescription}
                    </p>
                  )}

                {specs.length > 0 && (
                  <div className="border-t border-border pt-5">
                    <h2 className="mb-3 text-sm font-bold text-ink-primary">Specifications</h2>
                    <dl className="grid gap-3 sm:grid-cols-2">
                      {specs.map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded border border-border/80 bg-background/70 px-3.5 py-2.5"
                        >
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                            {k}
                          </dt>
                          <dd className="mt-0.5 text-sm font-semibold text-ink-primary">
                            {String(v)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                <div className="space-y-4 border-t border-border pt-5">
                  <div>
                    <h2 className="text-sm font-bold text-ink-primary">Full Description</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                      {display.description}
                    </p>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="flex items-center gap-2.5 rounded border border-border bg-surface-warm/60 px-3.5 py-2.5">
                      <Truck className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                          Delivery
                        </p>
                        <p className="text-xs font-semibold text-ink-primary">
                          {display.deliveryAvailable !== false
                            ? 'Courier / Delivery Available Across Bangladesh'
                            : 'Direct Pickup Only'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded border border-border bg-surface-warm/60 px-3.5 py-2.5">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                          Warranty
                        </p>
                        <p className="text-xs font-semibold text-ink-primary">
                          {display.hasWarranty && display.warrantyDays
                            ? `${display.warrantyDays} Days Warranty`
                            : 'No Warranty'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT SIDEBAR (4 cols, sticky — Matches Client Price + Store Card with Approve/Reject replacing Contact/Chat) */}
            <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
              <div className="space-y-4 rounded border border-border bg-surface p-5 shadow-sm">
                {/* Price */}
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

                {/* Store Information */}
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

                {/* Primary Actions: Approve & Reject (for Approvals) or Lifecycle Controls (for Products) */}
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
                        {isPendingRevision ? 'Approve Revision' : 'Approve Listing'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDecision('reject')}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded border border-rose-200 bg-rose-50 text-xs font-bold text-danger transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                        {isPendingRevision ? 'Reject Revision' : 'Reject Listing'}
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
        title={confirmDecision === 'approve' ? 'Approve this listing?' : 'Reject this listing?'}
        description={
          confirmDecision === 'approve'
            ? `"${display?.title || 'This listing'}" will be published live on the marketplace.`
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
