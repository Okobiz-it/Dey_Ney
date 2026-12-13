'use client';

import { SlidersHorizontal, X } from 'lucide-react';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { trackEvent } from '@/lib/tracker';
import { useLanguage } from '@/lib/i18n';
import { ActiveFilterChip } from './catalogHelpers';

export function CatalogTopBar(props: {
  resolvedHeading?: string;
  subheading?: string;
  hasMeta: boolean;
  totalCount: number;
  q: string;
  sort: string;
  setSort: (v: string) => void;
  activeChips: ActiveFilterChip[];
  clearAllFilters: () => void;
  setMobileFiltersOpen: (v: boolean) => void;
  applyFiltersToUrl: (patch: Record<string, string>) => void;
}) {
  const {
    resolvedHeading,
    subheading,
    hasMeta,
    totalCount,
    q,
    sort,
    setSort,
    activeChips,
    clearAllFilters,
    setMobileFiltersOpen,
    applyFiltersToUrl,
  } = props;
  const { lang, t } = useLanguage();

  return (
    <div className="rounded-lg border border-border bg-surface px-3.5 py-3 shadow-sm sm:px-5 sm:py-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div>
          {resolvedHeading && (
            <h1 className="text-base font-extrabold tracking-tight text-ink-primary sm:text-2xl">
              {resolvedHeading}
            </h1>
          )}
          <p className="mt-0.5 text-[11px] text-ink-secondary sm:text-sm">
            {subheading ? `${subheading} · ` : ''}
            {hasMeta
              ? `${totalCount}${lang === 'bn' ? '' : ' '}${t.catalog.listingsAvailable}`
              : t.catalog.loadingListings}
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-border bg-surface-warm px-2.5 text-[11px] font-semibold text-ink-primary sm:min-h-[38px] sm:px-3 sm:text-xs lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            {t.catalog.filters}
            {activeChips.length > 0 && (
              <span className="rounded-full bg-brand-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeChips.length}
              </span>
            )}
          </button>

          <label htmlFor="catalog-sort" className="visually-hidden">
            Sort listings
          </label>
          <ScrollableSelect
            id="catalog-sort"
            ariaLabel="Sort listings"
            value={sort}
            onValueChange={(val) => {
              setSort(val);
              trackEvent({ eventType: 'sort_changed', metadata: { sort: val } });
              applyFiltersToUrl({ sort: val });
            }}
            className="min-w-0 flex-1 sm:w-52 sm:flex-none"
            buttonClassName="min-h-[34px] bg-background text-[11px] font-semibold sm:min-h-[38px] sm:text-sm"
            options={[
              { value: 'popularity', label: t.catalog.sortPopular },
              { value: 'newest', label: t.catalog.sortNewest },
              { value: 'discount', label: t.catalog.sortDiscount },
              { value: 'price_asc', label: t.catalog.sortPriceAsc },
              { value: 'price_desc', label: t.catalog.sortPriceDesc },
              ...(q ? [{ value: 'relevance', label: t.catalog.sortRelevance }] : []),
            ]}
          />
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {activeChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.clear}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#ADB5BD] bg-surface-warm px-3 py-1 text-xs font-semibold text-ink-primary transition-colors hover:bg-[#CED4DA]"
            >
              {chip.label}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-1 text-xs font-semibold text-ink-secondary hover:text-brand-primary hover:underline"
          >
            {t.catalog.clearAll}
          </button>
        </div>
      )}
    </div>
  );
}
