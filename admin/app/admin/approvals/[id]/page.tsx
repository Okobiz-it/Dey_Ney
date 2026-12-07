'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';

const STATUS_BADGE: Record<string, string> = {
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  pending_review: 'border-amber-200 bg-amber-50 text-amber-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
  suspended: 'border-rose-200 bg-rose-50 text-rose-800',
  draft: 'border-border bg-surface-warm text-ink-secondary',
  archived: 'border-border bg-surface-warm text-ink-secondary',
};

export default function AdminApprovalDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const productId = params?.id;

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin-moderation-detail', productId],
    enabled: Boolean(productId),
    queryFn: () =>
      portalFetch<{ product: any; logs: any[] }>(`/moderation/${productId}`).then((r) => r.data),
  });

  const decide = async (decision: 'approve' | 'reject' | 'suspend') => {
    if (!productId) return;
    setFeedback(null);
    setBusy(true);
    try {
      await portalFetch(`/moderation/${productId}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reason: reason || undefined,
        }),
      });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-detail', productId] });
      void qc.invalidateQueries({ queryKey: ['admin-products'] });
      router.push('/admin/approvals');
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
      router.push('/admin/products');
    } catch (err) {
      setFeedback((err as Error).message);
      setBusy(false);
    }
  };

  const product = detailQuery.data?.product;
  const images = product?.images || [];
  const activeImg = images[selectedIdx] || images[0];
  const specs = product?.specifications ? Object.entries(product.specifications) : [];

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/approvals"
            className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Queue
          </Link>

          {product && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded border px-2.5 py-1 text-xs font-bold uppercase ${
                  STATUS_BADGE[product.status] || 'border-border bg-surface-warm text-ink-secondary'
                }`}
              >
                {String(product.status).replace('_', ' ')}
              </span>
              {product.ownershipType === 'admin' && (
                <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-bold text-ink-primary">
                  <img src="/images/dnm-badge.png" alt="DeyNey Official" className="h-4 w-auto" />
                  DeyNey Official
                </span>
              )}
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
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Gallery + Structured Product Details */}
            <div className="space-y-5 lg:col-span-8">
              <div className="rounded border border-border bg-surface p-4 shadow-sm">
                <div className="relative aspect-[16/10] overflow-hidden rounded bg-surface-warm">
                  {activeImg ? (
                    <img
                      src={resolveAssetUrl(activeImg.url)}
                      alt={product.title}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-ink-secondary">
                      No image uploaded
                    </div>
                  )}
                  {images.length > 0 && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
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
                          idx === selectedIdx ? 'border-brand-primary' : 'border-border opacity-75 hover:opacity-100'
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

              <div className="rounded border border-border bg-surface p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {product.categoryId?.name && (
                        <span className="font-bold uppercase tracking-wider text-brand-primary">
                          {product.categoryId.name}
                        </span>
                      )}
                      {product.condition && (
                        <span className="rounded border border-border bg-surface-warm px-2 py-0.5 font-semibold capitalize text-ink-primary">
                          {String(product.condition).replace('_', ' ')}
                        </span>
                      )}
                      <span className="rounded border border-border bg-surface-warm px-2 py-0.5 font-semibold capitalize text-ink-secondary">
                        {product.listingType || 'sell'}
                      </span>
                      {product.deliveryAvailable && (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                          <Truck className="h-3 w-3" />
                          Delivery Available
                        </span>
                      )}
                    </div>
                    <h1 className="text-2xl font-bold text-ink-primary">{product.title}</h1>
                  </div>

                  <div className="text-right">
                    <p className="text-2xl font-extrabold tabular-nums text-brand-primary">
                      {product.listingType === 'donate' || product.price === 0
                        ? 'Give for Free'
                        : formatBdt(product.price, product.priceType)}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      Submitted {new Date(product.createdAt).toLocaleDateString('en-BD')}
                    </p>
                  </div>
                </div>

                {specs.length > 0 && (
                  <dl className="grid gap-4 border-b border-border pb-4 text-sm sm:grid-cols-2">
                    {specs.map(([k, v]) => (
                      <div key={k} className="rounded bg-surface-warm px-3 py-2">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                          {k}
                        </dt>
                        <dd className="mt-0.5 font-semibold text-ink-primary">{String(v)}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                <div>
                  <h2 className="text-sm font-bold text-ink-primary">Full Description</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                    {product.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Seller Info & Moderation/Lifecycle Controls */}
            <div className="lg:col-span-4">
              <div className="space-y-5 lg:sticky lg:top-20">
              {/* Seller Profile Card */}
              <div className="rounded border border-border bg-surface p-5 shadow-sm space-y-3.5">
                <h2 className="border-b border-border pb-2 text-sm font-bold text-ink-primary">
                  {product.ownershipType === 'admin' ? 'Official Listing Owner' : 'Seller Contact Profile'}
                </h2>

                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-brand-primary text-xs font-bold text-white">
                    {(product.ownershipType === 'admin'
                      ? 'DN'
                      : product.sellerInfo?.name || product.vendorId?.businessName || 'CS'
                    )
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink-primary">
                      {product.ownershipType === 'admin'
                        ? 'DeyNey Official'
                        : product.sellerInfo?.name || product.vendorId?.businessName || 'Community Seller'}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-ink-secondary">
                      <MapPin className="h-3.5 w-3.5 text-accent" />
                      {product.locationDistrict || 'Dhaka'}
                    </p>
                  </div>
                </div>

                {product.sellerInfo && (
                  <div className="space-y-2 border-t border-border pt-3 text-xs">
                    {product.sellerInfo.mobile && (
                      <a
                        href={`tel:${product.sellerInfo.mobile}`}
                        className="flex items-center gap-2 rounded border border-border bg-surface-warm px-3 py-2 font-semibold text-ink-primary hover:border-brand-primary"
                      >
                        <Phone className="h-3.5 w-3.5 text-brand-primary" />
                        {product.sellerInfo.mobile}
                      </a>
                    )}
                    {product.sellerInfo.whatsapp && (
                      <a
                        href={`https://wa.me/${String(product.sellerInfo.whatsapp).replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp: {product.sellerInfo.whatsapp}
                      </a>
                    )}
                    {product.sellerInfo.messenger && (
                      <a
                        href={
                          String(product.sellerInfo.messenger).startsWith('http')
                            ? product.sellerInfo.messenger
                            : `https://m.me/${String(product.sellerInfo.messenger).replace(/^@/, '')}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 truncate rounded border border-blue-200 bg-blue-50 px-3 py-2 font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <User className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">Messenger: {product.sellerInfo.messenger}</span>
                      </a>
                    )}
                    {product.sellerInfo.email && (
                      <a
                        href={`mailto:${product.sellerInfo.email}`}
                        className="flex items-center gap-2 rounded border border-border bg-background px-3 py-2 text-ink-secondary hover:text-ink-primary"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {product.sellerInfo.email}
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Admin Action Panel */}
              <div className="rounded border border-border bg-surface p-5 shadow-sm space-y-3.5">
                <h2 className="border-b border-border pb-2 text-sm font-bold text-ink-primary">
                  Admin Actions
                </h2>

                <p className="flex items-center gap-1.5 rounded bg-surface-warm p-2.5 text-xs text-ink-secondary">
                  <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
                  {product.expiresAt
                    ? `Auto-expires on ${new Date(product.expiresAt).toLocaleDateString('en-BD')}`
                    : product.ownershipType === 'admin'
                    ? 'Official DeyNey listing (no auto-expiry)'
                    : 'Auto-expires 2 months after approval'}
                </p>

                {feedback && (
                  <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-800">{feedback}</div>
                )}

                {product.status === 'pending_review' ? (
                  <>
                    <textarea
                      rows={3}
                      placeholder="Rejection reason (required if rejecting)..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-full rounded border border-border bg-background p-2.5 text-xs focus:border-brand-primary focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide('approve')}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded bg-success px-3 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide('reject')}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded bg-danger px-3 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    {product.status !== 'suspended' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleUnlist('suspended')}
                        className="flex min-h-[38px] w-full items-center justify-center rounded border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        Unlist Product
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleUnlist('approved')}
                        className="flex min-h-[38px] w-full items-center justify-center rounded bg-success text-xs font-bold text-white hover:opacity-90"
                      >
                        Restore &amp; Publish
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void deleteProduct()}
                      className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded border border-rose-200 bg-rose-50 text-xs font-bold text-danger hover:bg-rose-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Product Permanently
                    </button>
                  </div>
                )}
              </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
