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
        <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
          {t.catalog.loadingListings}
        </div>
      }
    >
      <ProductsCatalogContent />
    </Suspense>
  );
}
