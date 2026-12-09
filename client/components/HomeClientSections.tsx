'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, History } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ProductItem } from '@/types/marketplace';
import { ProductCard } from './ProductCard';
import { FadeInSection } from './MotionPrimitives';
import { useLanguage } from '@/lib/i18n';

export function HomeClientSections() {
  const { t } = useLanguage();

  const recentlyViewed = useQuery({
    queryKey: ['recommendations', 'recently-viewed'],
    queryFn: () =>
      apiFetch<ProductItem[]>('/recommendations/recently-viewed?limit=8').then((r) => r.data),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  if (!recentlyViewed.data || recentlyViewed.data.length === 0) {
    return null;
  }

  return (
    <FadeInSection ariaLabelledBy="recently-viewed-heading">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-brand-primary shadow-sm">
          <History className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="recently-viewed-heading"
            className="text-xl font-extrabold tracking-tight text-ink-primary"
          >
            {t.home.recentlyViewed}
          </h2>
          <p className="text-xs text-ink-secondary">{t.home.recentlyViewedSub}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {recentlyViewed.data.map((p, idx) => (
          <ProductCard key={p._id} product={p} index={idx} sourceSection="recently_viewed" />
        ))}
      </div>

      <div className="mt-7 flex justify-center">
        <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="/products"
            className="group inline-flex min-h-[44px] items-center gap-2 rounded-md border border-brand-primary/30 bg-surface px-7 py-2.5 text-sm font-bold text-brand-primary shadow-sm transition-colors hover:border-brand-primary hover:bg-brand-primary hover:text-white hover:shadow-md"
          >
            <span>{t.home.viewAllProducts}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </motion.div>
      </div>
    </FadeInSection>
  );
}
