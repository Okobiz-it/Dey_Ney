'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Flag, MessageSquare, Phone, Search, User } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { PaginationBar } from '@/components/PaginationBar';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { portalFetch, resolveAssetUrl } from '@/lib/api';

function formatRowDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function AdminInquiriesPage() {
  const [status, setStatus] = useState('');
  const [entryType, setEntryType] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ['admin-inquiries', status, entryType, q, page],
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (status) sp.set('status', status);
      if (entryType) sp.set('entryType', entryType);
      if (q.trim()) sp.set('q', q.trim());
      return portalFetch<any[]>(`/inquiries?${sp.toString()}`);
    },
  });

  const items = listQuery.data?.data || [];
  const meta = listQuery.data?.meta || { page: 1, limit: 20, total: items.length, totalPages: 1 };

  return (
    <PortalShell portalKind="admin">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink-primary">Inquiry &amp; Reports</h1>
            <p className="text-xs text-ink-secondary">
              Review customer product inquiries and seller fraud/issue reports. Click any item to inspect and resolve.
            </p>
          </div>
          <span className="rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary">
            {meta.total} total records
          </span>
        </div>

        <div className="flex flex-wrap gap-3 rounded border border-border bg-surface p-3.5 shadow-sm">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              placeholder="Search by customer/reporter, phone, product, reason, or seller..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="min-h-[38px] w-full rounded border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>

          <ScrollableSelect
            value={entryType}
            onValueChange={(val) => {
              setEntryType(val);
              setPage(1);
            }}
            className="w-full sm:w-44"
            buttonClassName="min-h-[38px] bg-background text-xs font-medium"
            options={[
              { value: '', label: 'All Types' },
              { value: 'inquiry', label: 'Inquiries Only' },
              { value: 'report', label: 'Seller Reports Only' },
            ]}
          />

          <ScrollableSelect
            value={status}
            onValueChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
            className="w-full sm:w-44"
            buttonClassName="min-h-[38px] bg-background text-xs font-medium"
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'unseen', label: 'New (Unseen)' },
              { value: 'replied', label: 'Replied' },
              { value: 'spam', label: 'Spam' },
            ]}
          />
        </div>

        {items.length === 0 ? (
          <div className="rounded border border-border bg-surface p-10 text-center text-xs text-ink-secondary shadow-sm">
            No inquiries or reports matching this filter.
          </div>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded border border-border bg-surface shadow-sm">
            {items.map((item) => {
              const isReport = item.entryType === 'report';
              const isUnseen = item.seenByAdmin !== true && item.status === 'new';
              const thumb =
                item.productId?.images?.[0]?.variants?.thumb || item.productId?.images?.[0]?.url;

              return (
                <Link
                  key={item._id}
                  href={`/admin/inquiries/${item._id}`}
                  className={`group flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-surface-warm sm:flex-nowrap ${
                    isUnseen ? 'bg-amber-50/30' : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    {thumb ? (
                      <img
                        src={resolveAssetUrl(thumb)}
                        alt={item.productTitleSnapshot}
                        className="h-12 w-12 shrink-0 rounded border border-border bg-background object-cover"
                      />
                    ) : (
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded border ${
                          isReport
                            ? 'border-rose-200 bg-rose-50 text-danger'
                            : 'border-emerald-200 bg-emerald-50 text-brand-primary'
                        }`}
                      >
                        {isReport ? <Flag className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {isReport ? (
                          <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase text-danger">
                            <Flag className="h-3 w-3" />
                            Report
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-primary">
                            <MessageSquare className="h-3 w-3" />
                            Inquiry
                          </span>
                        )}

                        <p
                          className={`truncate text-sm text-ink-primary group-hover:text-brand-primary ${
                            isUnseen ? 'font-extrabold' : 'font-semibold'
                          }`}
                        >
                          {item.productTitleSnapshot}
                        </p>

                        {isReport && item.reportReason && (
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            {item.reportReason}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary">
                        <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
                          <User className="h-3 w-3" />
                          {item.customerName}
                        </span>
                        {(item.customerPhone || item.customerEmail) && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {item.customerPhone || item.customerEmail}
                          </span>
                        )}
                        {isReport && item.reportedSeller?.name && (
                          <span className="font-semibold text-danger">
                            Reported Seller: {item.reportedSeller.name}
                          </span>
                        )}
                        <span className="max-w-full truncate sm:max-w-md">{item.message}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex w-full shrink-0 items-center justify-between gap-3 text-xs sm:w-auto sm:justify-end">
                    {isUnseen && (
                      <span className="inline-flex items-center gap-1.5 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-600" aria-hidden="true" />
                        New
                      </span>
                    )}
                    {item.status === 'replied' && (
                      <span className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        Replied
                      </span>
                    )}
                    {item.status === 'spam' && (
                      <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                        Spam
                      </span>
                    )}
                    <span className="hidden whitespace-nowrap text-[11px] text-ink-secondary md:inline">
                      {formatRowDate(item.createdAt)}
                    </span>
                    <ChevronRight className="h-4 w-4 text-ink-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-brand-primary" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <PaginationBar
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          totalPages={meta.totalPages}
          onPageChange={setPage}
        />
      </div>
    </PortalShell>
  );
}
