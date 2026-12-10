'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Flag,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  ShieldAlert,
  User,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { formatBdt, formatWaMeNumber, portalFetch, resolveAssetUrl } from '@/lib/api';

const INQ_BADGE: Record<string, string> = {
  new: 'bg-amber-50 text-amber-800 border-amber-200',
  replied: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  closed: 'bg-surface-warm text-ink-secondary border-border',
  spam: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function AdminInquiryDetailPage() {
  const params = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin-inquiry-detail', params.id],
    enabled: Boolean(params.id),
    queryFn: () => portalFetch<any>(`/inquiries/${params.id}`).then((r) => r.data),
  });

  const updateStatus = async (status: 'replied' | 'closed' | 'spam') => {
    if (!params.id) return;
    setBusy(true);
    setFeedback(null);
    try {
      await portalFetch(`/inquiries/${params.id}/reply`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(note.trim() ? { vendorReply: note.trim() } : {}),
        }),
      });
      setFeedback({ kind: 'ok', text: `Marked as ${status}.` });
      void qc.invalidateQueries({ queryKey: ['admin-inquiry-detail', params.id] });
      void qc.invalidateQueries({ queryKey: ['admin-inquiries'] });
    } catch (err) {
      setFeedback({ kind: 'err', text: (err as Error).message || 'Failed to update status.' });
    } finally {
      setBusy(false);
    }
  };

  const item = detailQuery.data;
  const isReport = item?.entryType === 'report';
  const product = item?.productId;
  const thumb = product?.images?.[0]?.variants?.thumb || product?.images?.[0]?.url;

  const sellerProfile = item?.reportedSeller || {
    name:
      item?.ownershipType === 'admin'
        ? 'DeyNey Official'
        : product?.sellerInfo?.name || item?.vendorId?.businessName || 'Community Seller',
    mobile: product?.sellerInfo?.mobile || item?.vendorId?.publicContactPhone,
    whatsapp: product?.sellerInfo?.whatsapp || item?.vendorId?.whatsapp,
    email: product?.sellerInfo?.email || item?.vendorId?.publicContactEmail,
    district: product?.locationDistrict || item?.vendorId?.district,
  };

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/inquiries"
            className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-primary shadow-sm hover:border-brand-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Inquiry &amp; Reports
          </Link>

          {item && (
            <div className="flex flex-wrap items-center gap-2">
              {isReport ? (
                <span className="inline-flex items-center gap-1.5 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold uppercase text-danger">
                  <Flag className="h-3.5 w-3.5" />
                  Seller Report
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold uppercase text-brand-primary">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Customer Inquiry
                </span>
              )}
              <span
                className={`rounded border px-2.5 py-1 text-xs font-bold uppercase ${
                  INQ_BADGE[item.status] || 'border-border bg-surface-warm text-ink-secondary'
                }`}
              >
                {item.status}
              </span>
            </div>
          )}
        </div>

        {detailQuery.isLoading ? (
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary shadow-sm">
            Loading details...
          </div>
        ) : !item ? (
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-danger shadow-sm">
            Record not found.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Report/Inquiry Content + Product Info */}
            <div className="space-y-5 lg:col-span-8">
              <div className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h1 className="text-lg font-bold text-ink-primary">
                      {isReport ? 'Seller Report Details' : 'Customer Inquiry Message'}
                    </h1>
                    <p className="text-xs text-ink-secondary">
                      Submitted on {new Date(item.createdAt).toLocaleString('en-BD')}
                    </p>
                  </div>
                  {isReport && item.reportReason && (
                    <span className="inline-flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-700" />
                      {item.reportReason}
                    </span>
                  )}
                </div>

                <div className="rounded border border-border bg-background p-4 text-sm leading-relaxed text-ink-primary whitespace-pre-line">
                  {item.message}
                </div>

                {item.vendorReply && (
                  <div className="rounded border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
                    <p className="font-bold">Admin / Internal Note:</p>
                    <p className="mt-1 whitespace-pre-line">{item.vendorReply}</p>
                  </div>
                )}
              </div>

              {/* Linked Product Card */}
              <div className="rounded border border-border bg-surface p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h2 className="text-sm font-bold text-ink-primary">Associated Product Listing</h2>
                  {product?._id && (
                    <Link
                      href={`/admin/products/${product._id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
                    >
                      Inspect / Moderate Product
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  {thumb && (
                    <img
                      src={resolveAssetUrl(thumb)}
                      alt={item.productTitleSnapshot}
                      className="h-20 w-20 rounded border border-border bg-background object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-base font-bold text-ink-primary">
                      {product?.title || item.productTitleSnapshot}
                    </p>
                    {product && (
                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                        <span className="font-bold text-brand-primary">
                          {formatBdt(product.price, product.priceType)}
                        </span>
                        {product.locationDistrict && <span>{product.locationDistrict}</span>}
                        {product.status && (
                          <span className="rounded border border-border bg-surface-warm px-2 py-0.5 font-semibold capitalize">
                            {String(product.status).replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Reporter/Customer + Reported Seller + Status Actions */}
            <div className="space-y-5 lg:col-span-4">
              {/* Reporter / Customer Card */}
              <div className="rounded border border-border bg-surface p-5 shadow-sm space-y-3">
                <h2 className="border-b border-border pb-2 text-sm font-bold text-ink-primary">
                  {isReport ? 'Reporter Contact Info' : 'Customer Contact Info'}
                </h2>
                <div className="flex items-center gap-2.5 text-sm font-bold text-ink-primary">
                  <User className="h-4 w-4 text-brand-primary" />
                  {item.customerName}
                </div>
                {item.customerPhone && (
                  <a
                    href={`tel:${item.customerPhone}`}
                    className="flex items-center gap-2 rounded border border-border bg-surface-warm px-3 py-2 text-xs font-semibold text-ink-primary hover:border-brand-primary"
                  >
                    <Phone className="h-3.5 w-3.5 text-brand-primary" />
                    {item.customerPhone}
                  </a>
                )}
                {item.customerEmail && (
                  <a
                    href={`mailto:${item.customerEmail}`}
                    className="flex items-center gap-2 rounded border border-border bg-background px-3 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {item.customerEmail}
                  </a>
                )}
              </div>

              {/* Reported Seller / Listing Owner Card */}
              <div
                className={`rounded border p-5 shadow-sm space-y-3 ${
                  isReport ? 'border-rose-200 bg-rose-50/40' : 'border-border bg-surface'
                }`}
              >
                <h2 className="border-b border-border pb-2 text-sm font-bold text-ink-primary">
                  {isReport ? 'Reported Seller Information' : 'Listing Owner'}
                </h2>
                <p className="text-sm font-bold text-ink-primary">{sellerProfile.name}</p>
                {sellerProfile.district && (
                  <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                    <MapPin className="h-3.5 w-3.5 text-accent" />
                    {sellerProfile.district}
                  </p>
                )}
                {sellerProfile.mobile && (
                  <a
                    href={`tel:${sellerProfile.mobile}`}
                    className="flex items-center gap-2 rounded border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink-primary hover:border-brand-primary"
                  >
                    <Phone className="h-3.5 w-3.5 text-brand-primary" />
                    {sellerProfile.mobile}
                  </a>
                )}
                {sellerProfile.whatsapp && (
                  <a
                    href={`https://wa.me/${formatWaMeNumber(sellerProfile.whatsapp)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp: {sellerProfile.whatsapp}
                  </a>
                )}
                {sellerProfile.email && (
                  <p className="text-xs text-ink-secondary">Email: {sellerProfile.email}</p>
                )}
              </div>

              {/* Admin Action Card */}
              <div className="rounded border border-border bg-surface p-5 shadow-sm space-y-3">
                <h2 className="border-b border-border pb-2 text-sm font-bold text-ink-primary">
                  Admin Resolution
                </h2>
                {feedback && (
                  <p
                    className={`rounded border p-2.5 text-xs font-semibold ${
                      feedback.kind === 'err'
                        ? 'border-rose-200 bg-rose-50 text-rose-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}
                <textarea
                  rows={3}
                  placeholder="Optional admin resolution note..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded border border-border bg-background p-2.5 text-xs focus:border-brand-primary focus:outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('replied')}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded bg-brand-primary px-2 text-xs font-bold text-white hover:bg-brand-secondary disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Replied
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('closed')}
                    className="min-h-[38px] rounded border border-border bg-surface-warm px-2 text-xs font-bold text-ink-primary hover:border-brand-primary disabled:opacity-50"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('spam')}
                    className="min-h-[38px] rounded border border-rose-200 bg-rose-50 px-2 text-xs font-bold text-danger hover:bg-rose-600 hover:text-white disabled:opacity-50"
                  >
                    Spam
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
