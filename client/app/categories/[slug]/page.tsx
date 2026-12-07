import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { API_BASE_URL } from '@/lib/api';
import { CategoryItem } from '@/types/marketplace';
import { CatalogBrowser } from '@/components/CatalogBrowser';
import { CategoryHeader } from '@/components/CategoryHeader';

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
      `Browse approved ${data.category.name} products from community sellers on DeyNey.`,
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
      <CategoryHeader category={data.category} />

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
