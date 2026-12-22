'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CategoryItem } from '@/types/marketplace';
import { resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';

export function CategoryCarousel({
  categories,
  hideHeader = false,
  variant = 'home',
  onSelectCategory,
}: {
  categories: CategoryItem[];
  hideHeader?: boolean;
  variant?: 'home' | 'catalog';
  onSelectCategory?: (cat: CategoryItem) => void;
}) {
  const { lang, t } = useLanguage();
  const [visibleCount, setVisibleCount] = useState(variant === 'catalog' ? 4 : 5);
  const [offset, setOffset] = useState(0);
  const [animateTransition, setAnimateTransition] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const updateVisibleCount = () => {
      const w = window.innerWidth;
      if (variant === 'catalog') {
        if (w < 640) setVisibleCount(2);
        else if (w < 1280) setVisibleCount(3);
        else setVisibleCount(4);
      } else {
        if (w < 640) setVisibleCount(2);
        else if (w < 1024) setVisibleCount(3);
        else setVisibleCount(5);
      }
    };
    updateVisibleCount();
    window.addEventListener('resize', updateVisibleCount);
    return () => window.removeEventListener('resize', updateVisibleCount);
  }, [variant]);

  const categoryKey = categories.map((c) => c._id).join(',');
  useEffect(() => {
    setAnimateTransition(false);
    setOffset(0);
  }, [categoryKey]);

  const showControls = categories.length > visibleCount;
  const trackItems = showControls ? [...categories, ...categories] : categories;

  useEffect(() => {
    if (!showControls) {
      setOffset(0);
      return;
    }
    if (paused) return;

    const timer = setInterval(() => {
      setAnimateTransition(true);
      setOffset((prev) => prev + 1);
    }, 2600);

    return () => clearInterval(timer);
  }, [showControls, paused]);

  // Seamlessly reset to 0 after sliding through the first full loop
  useEffect(() => {
    if (!showControls || categories.length === 0) return;
    if (offset >= categories.length) {
      const resetTimer = setTimeout(() => {
        setAnimateTransition(false);
        setOffset(0);
      }, 520);
      return () => clearTimeout(resetTimer);
    }
  }, [offset, showControls, categories.length]);

  const handlePrev = () => {
    if (!showControls) return;
    if (offset === 0) {
      setAnimateTransition(false);
      setOffset(categories.length);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setAnimateTransition(true);
          setOffset(categories.length - 1);
        });
      });
      return;
    }
    setAnimateTransition(true);
    setOffset((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    if (!showControls) return;
    setAnimateTransition(true);
    setOffset((prev) => (prev >= categories.length ? categories.length : prev + 1));
  };

  const controlsNode = showControls ? (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous category"
        className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-surface text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={handleNext}
        aria-label="Next category"
        className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-surface text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  ) : null;

  const stepGapPx =
    visibleCount === 2 ? '5px' : visibleCount === 3 ? '4px' : visibleCount === 4 ? '3px' : '2.4px';
  const cardWidthClass =
    variant === 'catalog'
      ? 'w-[calc(50%-5px)] sm:w-[calc(33.333%-8px)] xl:w-[calc(25%-9px)]'
      : 'w-[calc(50%-5px)] sm:w-[calc(33.333%-8px)] lg:w-[calc(20%-9.6px)]';

  return (
    <section
      aria-labelledby={hideHeader ? undefined : 'categories-heading'}
      aria-label={hideHeader ? 'Subcategories' : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {!hideHeader ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 id="categories-heading" className="text-lg font-extrabold tracking-tight text-ink-primary sm:text-xl">
              {t.home.categories}
            </h2>
            <p className="text-[11px] text-mountain-mist-800 sm:text-xs">{t.home.categoriesSub}</p>
          </div>
          {controlsNode}
        </div>
      ) : (
        showControls && <div className="mb-2.5 flex justify-end">{controlsNode}</div>
      )}

      {categories.length === 0 ? (
        hideHeader ? null : (
          <div className="rounded border border-border bg-surface p-6 text-center text-sm text-ink-secondary">
            {t.home.noCategories}
          </div>
        )
      ) : (
        <div className="-my-2 overflow-x-hidden py-2">
          <div
            className={`flex gap-2.5 sm:gap-3 ${
              animateTransition ? 'transition-transform duration-500 ease-out' : ''
            }`}
            style={{
              transform: showControls
                ? `translateX(calc(-${offset} * (${100 / visibleCount}% + ${stepGapPx})))`
                : 'none',
            }}
          >
            {trackItems.map((cat, idx) => (
              <Link
                key={`${cat._id}-${idx}`}
                href={`/products?category=${encodeURIComponent(cat.slug)}`}
                onClick={(e) => {
                  if (onSelectCategory) {
                    e.preventDefault();
                    onSelectCategory(cat);
                  }
                }}
                className={`card-lift group flex shrink-0 items-center gap-2.5 rounded border border-border bg-surface p-2.5 hover:border-brand-primary sm:gap-3 sm:p-3.5 ${cardWidthClass}`}
              >
                <img
                  src={resolveAssetUrl(cat.imageUrl)}
                  alt={cat.name}
                  className="h-10 w-10 shrink-0 rounded border border-border bg-surface-warm object-cover transition-transform duration-300 group-hover:scale-105 sm:h-11 sm:w-11"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 text-xs font-bold leading-snug text-ink-primary group-hover:text-brand-primary sm:truncate sm:text-sm">
                    {lang === 'bn' && cat.nameBn ? cat.nameBn : cat.name}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
