'use client';

import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ProductForm } from '@/components/ProductForm';

export default function AdminNewProductPage() {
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
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                DeyNey Official
              </span>
            </div>
            <h1 className="text-xl font-bold text-ink-primary">Publish Official Marketplace Product</h1>
            <p className="text-xs text-ink-secondary">
              Admin-owned products are published directly with the DeyNey Official badge and full inventory tracking.
            </p>
          </div>
        </div>

        <ProductForm mode="admin_create" />
      </div>
    </PortalShell>
  );
}
