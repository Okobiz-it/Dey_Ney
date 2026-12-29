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
    staleTime: 60_000,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  if (!recentlyViewed.data || recentlyViewed.data.length === 0) {
    return null;
  }

  return (
    <FadeInSection ariaLabelledBy="recently-viewed-heading">
      <div className="mb-4 flex items-center gap-2.5 sm:mb-5 sm:gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-brand-primary shadow-sm sm:h-9 sm:w-9">
          <History className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="recently-viewed-heading"
            className="text-lg font-extrabold tracking-tight text-ink-primary sm:text-xl"
          >
            {t.home.recentlyViewed}
          </h2>
          <p className="text-[11px] text-mountain-mist-800 sm:text-xs">{t.home.recentlyViewedSub}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {recentlyViewed.data.map((p, idx) => (
          <ProductCard key={p._id} product={p} index={idx} sourceSection="recently_viewed" />
        ))}
      </div>

      <div className="mt-5 flex justify-center sm:mt-7">
        <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="/products"
            className="group inline-flex min-h-[38px] items-center gap-2 rounded-md border border-mountain-mist-600 bg-surface px-5 py-2 text-xs font-bold text-ink-primary shadow-sm transition-colors hover:border-brand-primary hover:bg-brand-primary hover:text-[#fafafa] hover:shadow-md sm:min-h-[44px] sm:px-7 sm:py-2.5 sm:text-sm"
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
