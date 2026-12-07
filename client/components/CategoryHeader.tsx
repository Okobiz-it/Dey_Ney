'use client';

import Link from 'next/link';
import { CategoryItem } from '@/types/marketplace';
import { useLanguage } from '@/lib/i18n';

export function CategoryHeader({ category }: { category: CategoryItem }) {
  const { lang, t } = useLanguage();
  const displayName = lang === 'bn' && category.nameBn ? category.nameBn : category.name;

  return (
    <div className="rounded border border-border bg-surface px-5 py-4">
      <nav aria-label="Breadcrumb" className="mb-1.5 text-xs text-ink-secondary">
        <Link href="/" className="hover:text-brand-primary">
          {t.nav.home}
        </Link>{' '}
        /{' '}
        <Link href="/products" className="hover:text-brand-primary">
          {t.catalog.allCategories}
        </Link>{' '}
        / <span className="font-medium text-ink-primary">{displayName}</span>
      </nav>
      <h1 className="text-xl font-bold text-ink-primary sm:text-2xl">
        {displayName}
        {category.nameBn && lang === 'en' ? (
          <span className="ml-2 text-base font-normal text-ink-secondary">({category.nameBn})</span>
        ) : null}
      </h1>
      {category.description && (
        <p className="mt-1 max-w-3xl text-xs text-ink-secondary sm:text-sm">{category.description}</p>
      )}
    </div>
  );
}
