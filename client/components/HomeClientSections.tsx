'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Compass, History, TrendingUp } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ProductItem } from '@/types/marketplace';
import { ProductCard, ProductCardSkeleton } from './ProductCard';
import { trackEvent } from '@/lib/tracker';
import { useLanguage } from '@/lib/i18n';

interface HomeRecommendationResponse {
  mode: 'personalized' | 'cold_start';
  products: ProductItem[];
}

export function HomeClientSections() {
  const { t } = useLanguage();
  const homeRecs = useQuery({
    queryKey: ['recommendations', 'home'],
    queryFn: () => apiFetch<HomeRecommendationResponse>('/recommendations/home?limit=8').then((r) => r.data),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const recentlyViewed = useQuery({
    queryKey: ['recommendations', 'recently-viewed'],
    queryFn: () => apiFetch<ProductItem[]>('/recommendations/recently-viewed?limit=8').then((r) => r.data),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (!homeRecs.data?.products?.length) return;
    homeRecs.data.products.slice(0, 5).forEach((p) => {
      trackEvent(
        {
          eventType: 'recommendation_impression',
          productId: p._id,
          categoryId: typeof p.categoryId === 'object' ? p.categoryId._id : p.categoryId,
          sourceSection:
            homeRecs.data.mode === 'personalized' ? 'home_picked_for_you' : 'home_trending_fallback',
        },
        `rec-imp-${p._id}`
      );
    });
  }, [homeRecs.data]);

  const isPersonalized = homeRecs.data?.mode === 'personalized';

  return (
    <>
      <section aria-labelledby="rec-section-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isPersonalized ? (
              <Compass className="h-5 w-5 text-accent" aria-hidden="true" />
            ) : (
              <TrendingUp className="h-5 w-5 text-brand-primary" aria-hidden="true" />
            )}
            <h2 id="rec-section-heading" className="text-xl font-bold text-ink-primary">
              {isPersonalized ? t.home.pickedForYou : t.home.trendingNow}
            </h2>
          </div>

          <Link href="/products" className="text-xs font-semibold text-brand-primary hover:underline">
            {t.home.viewAllProducts}
          </Link>
        </div>

        {homeRecs.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : homeRecs.data?.products?.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {homeRecs.data.products.map((p, idx) => (
              <ProductCard
                key={p._id}
                product={p}
                index={idx}
                sourceSection={isPersonalized ? 'home_picked_for_you' : 'home_trending'}
                isRecommendation
              />
            ))}
          </div>
        ) : (
          <div className="rounded border border-border bg-surface p-6 text-center text-sm text-ink-secondary">
            No listings available yet.
          </div>
        )}
      </section>

      {recentlyViewed.data && recentlyViewed.data.length > 0 && (
        <section aria-labelledby="recently-viewed-heading">
          <div className="mb-5 flex items-center gap-2">
            <History className="h-5 w-5 text-brand-primary" aria-hidden="true" />
            <h2 id="recently-viewed-heading" className="text-xl font-bold text-ink-primary">
              {t.home.recentlyViewed}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentlyViewed.data.map((p, idx) => (
              <ProductCard key={p._id} product={p} index={idx} sourceSection="recently_viewed" />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
