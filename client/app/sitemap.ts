import type { MetadataRoute } from 'next';
import { API_BASE_URL } from '@/lib/api';

export const dynamic = 'force-dynamic';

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
  ];

  try {
    const [catRes, prodRes] = await Promise.all([
      fetch(`${API_BASE_URL}/categories`, { cache: 'no-store' }),
      fetch(`${API_BASE_URL}/products/public?limit=100`, { cache: 'no-store' }),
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

    if (prodRes.ok) {
      const prodJson = await prodRes.json();
      for (const p of prodJson?.data || []) {
        entries.push({
          url: `${siteUrl}/products/${p.slug}`,
          lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }
    }
  } catch {
    // Graceful fallback when backend is offline during static inspection
  }

  return entries;
}
