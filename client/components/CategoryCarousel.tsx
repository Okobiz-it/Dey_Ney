'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CategoryItem } from '@/types/marketplace';
import { resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';

const VISIBLE_COUNT = 5;

export function CategoryCarousel({ categories }: { categories: CategoryItem[] }) {
  const { lang, t } = useLanguage();
  const [offset, setOffset] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);

  const maxOffset = Math.max(0, categories.length - VISIBLE_COUNT);
  const showControls = categories.length > VISIBLE_COUNT;

  useEffect(() => {
    if (!showControls || paused) return;

    const timer = setInterval(() => {
      setOffset((prev) => {
        if (direction === 1) {
          if (prev >= maxOffset) {
            setDirection(-1);
            return Math.max(0, prev - 1);
          }
          return prev + 1;
        } else {
          if (prev <= 0) {
            setDirection(1);
            return Math.min(maxOffset, prev + 1);
          }
          return prev - 1;
        }
      });
    }, 2800);

    return () => clearInterval(timer);
  }, [showControls, paused, direction, maxOffset]);

  const handlePrev = () => {
    setDirection(-1);
    setOffset((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setDirection(1);
    setOffset((prev) => Math.min(maxOffset, prev + 1));
  };

  return (
    <section
      aria-labelledby="categories-heading"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 id="categories-heading" className="text-xl font-extrabold tracking-tight text-ink-primary">
            {t.home.categories}
          </h2>
          <p className="text-xs text-ink-secondary">{t.home.categoriesSub}</p>
        </div>

        {showControls && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={offset === 0}
              aria-label="Previous category"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-surface text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={offset >= maxOffset}
              aria-label="Next category"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-surface text-ink-primary transition-colors hover:border-brand-primary hover:text-brand-primary disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {categories.length === 0 ? (
        <div className="rounded border border-border bg-surface p-6 text-center text-sm text-ink-secondary">
          {t.home.noCategories}
        </div>
      ) : (
        <div className="overflow-x-hidden py-2 -my-2">
          <div
            className="flex gap-3 transition-transform duration-500 ease-out"
            style={{
              transform: showControls
                ? `translateX(calc(-${offset} * (20% + 2.4px)))`
                : 'none',
            }}
          >
            {categories.map((cat) => (
              <Link
                key={cat._id}
                href={`/categories/${cat.slug}`}
                className="card-lift group flex w-[calc(50%-6px)] shrink-0 items-center gap-3 rounded border border-border bg-surface p-3.5 hover:border-brand-primary sm:w-[calc(33.333%-8px)] lg:w-[calc(20%-9.6px)]"
              >
                <img
                  src={resolveAssetUrl(cat.imageUrl)}
                  alt={cat.name}
                  className="h-11 w-11 shrink-0 rounded border border-border bg-surface-warm object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-ink-primary group-hover:text-brand-primary">
                    {lang === 'bn' && cat.nameBn ? cat.nameBn : cat.name}
                  </h3>
                  {lang === 'en' && cat.nameBn && (
                    <p className="truncate text-xs text-ink-secondary">{cat.nameBn}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
