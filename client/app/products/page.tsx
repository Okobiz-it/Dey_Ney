'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CatalogBrowser } from '@/components/CatalogBrowser';

function ProductsCatalogContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q') || '';

  return (
    <CatalogBrowser
      basePath="/products"
      sourceSection="catalog"
      heading={q ? `Results for "${q}"` : 'Marketplace Product Catalog'}
    />
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
          Loading marketplace catalog...
        </div>
      }
    >
      <ProductsCatalogContent />
    </Suspense>
  );
}
