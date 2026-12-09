'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CatalogBrowser } from '@/components/CatalogBrowser';
import { useLanguage } from '@/lib/i18n';

function ProductsCatalogContent() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const q = searchParams.get('q') || '';

  return (
    <CatalogBrowser
      basePath="/products"
      sourceSection="catalog"
      heading={q ? `${t.catalog.resultsFor} "${q}"` : t.catalog.catalogTitle}
    />
  );
}

export default function ProductsPage() {
  const { t } = useLanguage();

  return (
    <Suspense
      fallback={
        <div className="min-h-[75vh] space-y-5">
          <div className="h-20 animate-pulse rounded-lg border border-border bg-surface" />
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="hidden h-[560px] animate-pulse rounded-lg border border-border bg-surface lg:col-span-3 lg:block" />
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-9 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-lg border border-border bg-surface"
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <ProductsCatalogContent />
    </Suspense>
  );
}
