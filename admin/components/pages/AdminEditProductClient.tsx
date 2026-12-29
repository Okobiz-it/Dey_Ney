'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Package } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ProductForm } from '@/components/ProductForm';
import { portalFetch } from '@/lib/api';

export function AdminEditProductClient({ id }: { id: string }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin-product-detail', id],
    queryFn: () => portalFetch<any>(`/products/${id}`).then((r) => r.data),
  });

  const isOfficial = !data?.ownershipType || data?.ownershipType === 'admin';

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-6 py-4 shadow-sm">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
              <Link
                href="/admin/products"
                className="inline-flex items-center gap-1.5 font-semibold text-brand-primary hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to All Products
              </Link>
              <span>•</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-warm px-2.5 py-0.5 text-[11px] font-semibold text-ink-primary">
                <Package className="h-3 w-3 text-brand-primary" />
                {isOfficial ? 'DeyNey Official' : 'Community Listing'}
              </span>
              {data?.status && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-emerald-700">
                  {data.status}
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold text-ink-primary">
              {data?.title ? `Edit: ${data.title}` : 'Edit Marketplace Product'}
            </h1>
          </div>

          {data?._id && (
            <Link
              href={`/admin/products/${data._id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-ink-primary hover:bg-surface-warm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Full Details
            </Link>
          )}
        </div>

        {isLoading ? (
          <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-border bg-surface p-8 shadow-sm">
            <LoadingSpinner size="lg" label="Loading product details..." />
          </div>
        ) : isError || !data ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 shadow-sm">
            <p className="font-semibold">
              {(error as Error)?.message || 'Unable to load this product for editing.'}
            </p>
            <Link
              href="/admin/products"
              className="mt-3 inline-flex items-center gap-1.5 rounded border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to All Products
            </Link>
          </div>
        ) : (
          <ProductForm mode="admin_edit" initialProduct={data} />
        )}
      </div>
    </PortalShell>
  );
}
