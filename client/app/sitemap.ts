import type { MetadataRoute } from 'next';
import { API_BASE_URL } from '@/lib/api';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'http://localhost:3000';
  const entries: MetadataRoute.Sitemap = [
    { url: siteUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/products`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.9 },
    { url: `${siteUrl}/privacy`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
    { url: `${siteUrl}/terms`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
  ];

  try {
    const [catRes, firstProdRes] = await Promise.all([
      fetch(`${API_BASE_URL}/categories`, { next: { revalidate: 3600 } }),
      fetch(`${API_BASE_URL}/products/public?page=1&limit=100`, { next: { revalidate: 3600 } }),
    ]);

    if (catRes.ok) {
      const catJson = await catRes.json();
      for (const c of catJson?.data?.categories || []) {
        entries.push({
          url: `${siteUrl}/categories/${c.slug}`,
          lastModified: new Date(),
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    }

    if (firstProdRes.ok) {
      const firstJson = await firstProdRes.json();
      const totalPages = Math.min(Number(firstJson?.meta?.totalPages) || 1, 100);
      const appendProducts = (list: Array<{ slug?: string; updatedAt?: string }>) => {
        for (const p of list) {
          if (!p?.slug) continue;
          entries.push({
            url: `${siteUrl}/products/${p.slug}`,
            lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
            changeFrequency: 'daily',
            priority: 0.8,
          });
        }
      };

      appendProducts(Array.isArray(firstJson?.data) ? firstJson.data : []);

      // Fetch remaining pages in small batches so sitemaps never silently drop products > 100
      for (let page = 2; page <= totalPages; page += 5) {
        const batch = [];
        for (let p = page; p < Math.min(page + 5, totalPages + 1); p += 1) {
          batch.push(
            fetch(`${API_BASE_URL}/products/public?page=${p}&limit=100`, {
              next: { revalidate: 3600 },
            })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          );
        }
        const results = await Promise.all(batch);
        for (const json of results) {
          if (Array.isArray(json?.data)) appendProducts(json.data);
        }
      }
    }
  } catch {
    // Graceful fallback when backend is offline during static inspection
  }

  return entries;
}
