import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { API_BASE_URL } from '@/lib/api';
import { CategoryItem } from '@/types/marketplace';
import { CatalogBrowser } from '@/components/CatalogBrowser';

export const dynamic = 'force-dynamic';

async function getCategoryDetails(slug: string) {
  try {
    const catRes = await fetch(`${API_BASE_URL}/categories/slug/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    });
    if (!catRes.ok) return null;
    const catJson = await catRes.json();
    return {
      category: catJson.data.category as CategoryItem,
      children: (catJson.data.children || []) as CategoryItem[],
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryDetails(slug);
  if (!data) return { title: 'Category Not Found' };
  return {
    title: data.category.seoTitle || data.category.name,
    description:
      data.category.seoDescription ||
      data.category.description ||
      `Browse approved ${data.category.name} products from Bangladeshi vendors on BongoHaat.`,
    alternates: { canonical: `/categories/${data.category.slug}` },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCategoryDetails(slug);
  if (!data) notFound();

  return (
    <div className="space-y-5">
      <div className="rounded border border-border bg-surface px-5 py-4">
        <nav aria-label="Breadcrumb" className="mb-1.5 text-xs text-ink-secondary">
          <Link href="/" className="hover:text-brand-primary">
            Home
          </Link>{' '}
          /{' '}
          <Link href="/products" className="hover:text-brand-primary">
            All Categories
          </Link>{' '}
          / <span className="font-medium text-ink-primary">{data.category.name}</span>
        </nav>
        <h1 className="text-xl font-bold text-ink-primary sm:text-2xl">
          {data.category.name}
          {data.category.nameBn ? (
            <span className="ml-2 text-base font-normal text-ink-secondary">
              ({data.category.nameBn})
            </span>
          ) : null}
        </h1>
        {data.category.description && (
          <p className="mt-1 max-w-3xl text-xs text-ink-secondary sm:text-sm">
            {data.category.description}
          </p>
        )}
      </div>

      <Suspense
        fallback={
          <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
            Loading category filters and listings...
          </div>
        }
      >
        <CatalogBrowser
          basePath={`/categories/${slug}`}
          lockedCategory={data.category}
          subcategories={data.children}
          sourceSection="category_page"
        />
      </Suspense>
    </div>
  );
}
