'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Clock, Mail, MapPin, MessageCircle, Phone, User, XCircle } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { formatBdt, portalFetch, resolveAssetUrl } from '@/lib/api';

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
      router.push('/admin/approvals');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const product = detailQuery.data?.product;
  const images = product?.images || [];
  const activeImg = images[selectedIdx] || images[0];

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/admin/approvals"
            className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary hover:border-brand-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Approval Queue
          </Link>
        </div>

        {detailQuery.isLoading ? (
          <div className="rounded border border-border bg-surface p-8 text-center text-sm text-ink-secondary">
            Loading submission details...
          </div>
        ) : !product ? (
          <div className="rounded border border-border bg-surface p-8 text-center text-sm text-danger">
            Submission not found.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Gallery & Description */}
            <div className="space-y-5 lg:col-span-8">
              <div className="rounded border border-border bg-surface p-4 shadow-sm">
                <div className="aspect-[16/10] overflow-hidden rounded bg-surface-warm">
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
                </div>

                {images.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {images.map((img: any, idx: number) => (
                      <button
                        key={`${img.url}-${idx}`}
                        type="button"
                        onClick={() => setSelectedIdx(idx)}
                        className={`h-16 w-20 shrink-0 overflow-hidden rounded border-2 ${
                          idx === selectedIdx ? 'border-brand-primary' : 'border-border'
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

              <div className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-amber-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-amber-800">
                    Status: {product.status}
                  </span>
                  {product.condition && (
                    <span className="rounded border border-border bg-surface-warm px-2.5 py-0.5 text-xs font-semibold capitalize">
                      Condition: {String(product.condition).replace('_', ' ')}
                    </span>
                  )}
                  <span className="rounded border border-border bg-surface-warm px-2.5 py-0.5 text-xs font-semibold capitalize">
                    Type: {product.listingType || 'sell'}
                  </span>
                </div>

                <h1 className="text-2xl font-bold text-ink-primary">{product.title}</h1>
                <p className="text-xl font-extrabold text-brand-primary">
                  {product.listingType === 'donate' || product.price === 0
                    ? 'Give for Free'
                    : formatBdt(product.price, product.priceType)}
                </p>

                <div className="border-t border-border pt-4">
                  <h2 className="text-sm font-bold text-ink-primary">Full Product Description</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                    {product.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Seller Info & Moderation Decision */}
            <div className="space-y-5 lg:col-span-4">
              <div className="rounded border border-border bg-surface p-5 shadow-sm space-y-3">
                <h2 className="border-b border-border pb-2 text-sm font-bold text-ink-primary">
                  Seller Contact Details
                </h2>

                <div className="space-y-2 text-xs">
                  <p className="flex items-center gap-2 font-semibold text-ink-primary">
                    <User className="h-4 w-4 text-brand-primary" />
                    {product.sellerInfo?.name || product.vendorId?.businessName || 'Community Seller'}
                  </p>
                  <p className="flex items-center gap-2 text-ink-secondary">
                    <MapPin className="h-4 w-4 text-accent" />
                    {product.locationDistrict || 'Dhaka'}
                  </p>
                  {product.sellerInfo?.mobile && (
                    <p className="flex items-center gap-2 text-ink-primary">
                      <Phone className="h-4 w-4 text-brand-primary" />
                      Mobile: <strong>{product.sellerInfo.mobile}</strong>
                    </p>
                  )}
                  {product.sellerInfo?.whatsapp && (
                    <p className="flex items-center gap-2 text-emerald-700">
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp: <strong>{product.sellerInfo.whatsapp}</strong>
                    </p>
                  )}
                  {product.sellerInfo?.messenger && (
                    <p className="break-all text-blue-700">
                      Messenger: <strong>{product.sellerInfo.messenger}</strong>
                    </p>
                  )}
                  {product.sellerInfo?.email && (
                    <p className="flex items-center gap-2 text-ink-secondary">
                      <Mail className="h-4 w-4" />
                      {product.sellerInfo.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded border border-border bg-surface p-5 shadow-sm space-y-3">
                <h2 className="border-b border-border pb-2 text-sm font-bold text-ink-primary">
                  Admin Review Decision
                </h2>
                <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                  <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
                  Approving publishes this listing for <strong>2 months</strong> before automatic removal.
                </p>

                {feedback && (
                  <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-800">{feedback}</div>
                )}

                <textarea
                  rows={3}
                  placeholder="Rejection reason or admin moderation note..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded border border-border bg-background p-2.5 text-xs focus:border-brand-primary focus:outline-none"
                />

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide('approve')}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded bg-success px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve &amp; Publish (2-Month Expiry)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide('reject')}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded bg-danger px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Listing
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
