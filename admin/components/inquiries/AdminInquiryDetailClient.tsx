'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Flag,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  ShieldAlert,
  Store,
  User,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { formatBdt, formatWaMeNumber, portalFetch, resolveAssetUrl } from '@/lib/api';
import { formatInquiryDateTime, InquiryResolutionSidebar } from './InquiryResolutionSidebar';

export function AdminInquiryDetailClient({ id }: { id: string }) {
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin-inquiry-detail', id],
    enabled: Boolean(id),
    queryFn: () => portalFetch<any>(`/inquiries/${id}`).then((r) => r.data),
  });

  const item = detailQuery.data;

  useEffect(() => {
    if (!item?._id) return;
    setNote(item.vendorReply || '');
    void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
    void qc.invalidateQueries({ queryKey: ['admin-inquiries'] });
  }, [item?._id, item?.vendorReply, qc]);

  const updateStatus = async (status: 'new' | 'replied' | 'spam') => {
    if (!id) return;
    setBusy(true);
    setFeedback(null);
    try {
      await portalFetch(`/inquiries/${id}/reply`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(status !== 'new' ? { vendorReply: note.trim() } : {}),
        }),
      });
      setFeedback({
        kind: 'ok',
        text:
          status === 'new'
            ? 'Resolution undone. You can edit the note or choose a new action.'
            : status === 'replied'
            ? 'Marked as Replied.'
            : 'Marked as Spam.',
      });
      await qc.invalidateQueries({ queryKey: ['admin-inquiry-detail', id] });
      void qc.invalidateQueries({ queryKey: ['admin-inquiries'] });
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
    } catch (err) {
      setFeedback({ kind: 'err', text: (err as Error).message || 'Failed to update status.' });
    } finally {
      setBusy(false);
    }
  };

  const isReport = item?.entryType === 'report';
  const isResolved = item?.status === 'replied' || item?.status === 'spam';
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

  const customerName = String(item?.customerName || 'Customer').trim();

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/inquiries"
            className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Inquiry &amp; Reports
          </Link>

          {item && (
            <span className="text-[11px] font-medium text-ink-secondary">
              Reference ID: <span className="font-mono text-ink-primary">{String(item._id).slice(-8).toUpperCase()}</span>
            </span>
          )}
        </div>

        {detailQuery.isLoading ? (
          <div className="flex min-h-[260px] items-center justify-center rounded border border-border bg-surface p-12 shadow-sm">
            <LoadingSpinner size="lg" label="Loading record details..." />
          </div>
        ) : !item ? (
          <div className="rounded border border-border bg-surface p-12 text-center text-sm text-danger shadow-sm">
            Record not found.
          </div>
        ) : (
          <>
            <div className="rounded border border-border bg-surface p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {isReport ? (
                      <span className="inline-flex items-center gap-1.5 rounded border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-danger">
                        <Flag className="h-3 w-3" />
                        Seller Report
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-brand-primary">
                        <MessageSquare className="h-3 w-3" />
                        Customer Inquiry
                      </span>
                    )}

                    {item.status === 'replied' && (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Replied
                      </span>
                    )}
                    {item.status === 'spam' && (
                      <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-rose-800">
                        <Ban className="h-3 w-3" />
                        Spam
                      </span>
                    )}
                    {!isResolved && (
                      <span className="inline-flex items-center rounded border border-border bg-surface-warm px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                        Awaiting Resolution
                      </span>
                    )}
                  </div>

                  <h1 className="text-lg font-bold tracking-tight text-ink-primary sm:text-xl">
                    {product?.title || item.productTitleSnapshot}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-brand-primary" />
                      Submitted {formatInquiryDateTime(item.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-brand-primary" />
                      {isReport ? 'Reported by' : 'From'}{' '}
                      <strong className="font-semibold text-ink-primary">{item.customerName}</strong>
                    </span>
                  </div>
                </div>

                {isReport && item.reportReason && (
                  <div className="flex items-center gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                        Report Reason
                      </p>
                      <p>{item.reportReason}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <section className="overflow-hidden rounded border border-border bg-surface shadow-sm">
                  <div className="flex items-center justify-between border-b border-border bg-surface-warm px-5 py-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                      {isReport ? 'Report Details' : 'Customer Message'}
                    </h2>
                    {item.source && (
                      <span className="rounded border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold capitalize text-ink-secondary">
                        {String(item.source).replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                  <div className="p-5">
                    <div className="rounded border border-border bg-background p-4 text-sm leading-relaxed text-ink-primary whitespace-pre-line">
                      {item.message}
                    </div>
                  </div>
                </section>

                <section className="overflow-hidden rounded border border-border bg-surface shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-warm px-5 py-3">
                    <h2 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                      <Package className="h-3.5 w-3.5 text-brand-primary" />
                      Listing &amp; {isReport ? 'Reported Seller' : 'Owner'} Context
                    </h2>
                    {product?._id && (
                      <Link
                        href={`/admin/products/${product._id}`}
                        className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-brand-primary transition-colors hover:border-brand-primary"
                      >
                        Inspect Product
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>

                  <div className="divide-y divide-border">
                    {product ? (
                      <div className="flex flex-wrap items-center gap-4 p-5">
                        {thumb ? (
                          <img
                            src={resolveAssetUrl(thumb)}
                            alt={product.title || item.productTitleSnapshot}
                            className="h-16 w-16 shrink-0 rounded border border-border bg-background object-cover"
                          />
                        ) : (
                          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded border border-border bg-background text-ink-secondary">
                            <Package className="h-6 w-6" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-sm font-bold text-ink-primary">
                            {product.title || item.productTitleSnapshot}
                          </p>
                          <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-secondary">
                            <span className="font-bold text-brand-primary">
                              {formatBdt(product.price, product.priceType)}
                            </span>
                            {product.locationDistrict && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {product.locationDistrict}
                              </span>
                            )}
                            {product.status && (
                              <span className="rounded border border-border bg-surface-warm px-2 py-0.5 text-[11px] font-semibold capitalize text-ink-primary">
                                {String(product.status).replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="px-5 py-4 text-xs text-ink-secondary">
                        Direct contact submission — no linked product listing.
                      </div>
                    )}

                    <div className={`p-5 ${isReport ? 'bg-rose-50/30' : ''}`}>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                          <Store className={`h-3.5 w-3.5 ${isReport ? 'text-danger' : 'text-brand-primary'}`} />
                          {isReport ? 'Reported Seller Details' : 'Listing Owner'}
                        </span>
                        {sellerProfile.district && (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-secondary">
                            <MapPin className="h-3 w-3 text-accent" />
                            {sellerProfile.district}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-bold text-ink-primary">{sellerProfile.name}</p>

                      {(sellerProfile.mobile || sellerProfile.whatsapp || sellerProfile.email) && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {sellerProfile.mobile && (
                            <a
                              href={`tel:${sellerProfile.mobile}`}
                              className="flex items-center gap-2 rounded border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-primary"
                            >
                              <Phone className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                              <span className="truncate">{sellerProfile.mobile}</span>
                            </a>
                          )}
                          {sellerProfile.whatsapp && (
                            <a
                              href={`https://wa.me/${formatWaMeNumber(sellerProfile.whatsapp)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">WhatsApp: {sellerProfile.whatsapp}</span>
                            </a>
                          )}
                          {sellerProfile.email && (
                            <a
                              href={`mailto:${sellerProfile.email}`}
                              className="flex items-center gap-2 rounded border border-border bg-surface px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-brand-primary hover:text-ink-primary sm:col-span-2"
                            >
                              <Mail className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{sellerProfile.email}</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              <InquiryResolutionSidebar
                item={item}
                isReport={isReport}
                isResolved={isResolved}
                customerName={customerName}
                note={note}
                setNote={setNote}
                busy={busy}
                feedback={feedback}
                onUpdateStatus={updateStatus}
              />
            </div>
          </>
        )}
      </div>
    </PortalShell>
  );
}
