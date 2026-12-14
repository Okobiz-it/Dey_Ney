import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { API_BASE_URL, resolveAssetUrl } from '@/lib/api';
import { ProductItem } from '@/types/marketplace';
import { ProductDetailClient } from '@/components/ProductDetailClient';

export const dynamic = 'force-dynamic';

async function fetchProductBySlug(slug: string): Promise<{
  product: ProductItem;
  relatedCategoryProducts: ProductItem[];
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/products/slug/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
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
  const data = await fetchProductBySlug(slug);
  if (!data) {
    return { title: 'Product Not Found' };
  }
  const p = data.product;
  const title = p.seoTitle || p.title;
  const description = p.seoDescription || p.shortDescription;
  const mainImg = p.images?.[0]?.url ? resolveAssetUrl(p.images[0].url) : undefined;

  return {
    title,
    description,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: {
      title,
      description,
      type: 'website',
      ...(mainImg ? { images: [{ url: mainImg }] } : {}),
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await fetchProductBySlug(slug);
  if (!data) notFound();

  const p = data.product;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.title,
    description: p.shortDescription,
    image: p.images?.map((i) => resolveAssetUrl(i.url)) || [],
    ...(p.price !== null && p.price !== undefined
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'BDT',
            price: p.price,
            availability:
              p.availability === 'out_of_stock'
                ? 'https://schema.org/OutOfStock'
                : 'https://schema.org/InStock',
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd)
            .replace(/</g, '\\u003c')
            .replace(/>/g, '\\u003e')
            .replace(/&/g, '\\u0026'),
        }}
      />
      <ProductDetailClient
        product={p}
        relatedCategoryProducts={data.relatedCategoryProducts || []}
      />
    </>
  );
}
