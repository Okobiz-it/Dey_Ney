'use client';

import { ChevronRight, Filter, MapPin, RotateCcw, Search, X } from 'lucide-react';
import { CategoryItem } from '@/types/marketplace';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { CatalogCategoryTree } from './CatalogCategoryTree';
import { CatalogAttributeFilters } from './CatalogAttributeFilters';

export function CatalogFilterSidebar(props: {
  activeChipsCount: number;
  clearAllFilters: () => void;
  searchInput: string;
  setSearchInput: (v: string) => void;
  setQ: (v: string) => void;
  applyFiltersToUrl: (patch: Record<string, string>) => void;
  division: string;
  district: string;
  setDivision: (v: string) => void;
  setDistrict: (v: string) => void;
  setLocationModalOpen: (v: boolean) => void;
  openSections: {
    categories: boolean;
    price: boolean;
    seller: boolean;
    listingType: boolean;
    condition: boolean;
    availability: boolean;
    pricing: boolean;
  };
  toggleSection: (
    key: 'categories' | 'price' | 'seller' | 'listingType' | 'condition' | 'availability' | 'pricing'
  ) => void;
  lockedCategory?: CategoryItem;
  subcategories: CategoryItem[];
  sourceSection: string;
  category: string;
  topCategories: CategoryItem[];
  allCategories: CategoryItem[];
  expandedCatIds: Record<string, boolean>;
  showAllCategories: boolean;
  setShowAllCategories: React.Dispatch<React.SetStateAction<boolean>>;
  toggleCatExpand: (id: string) => void;
  setCategory: (v: string) => void;
  setMobileFiltersOpen: (v: boolean) => void;
  minPrice: string;
  maxPrice: string;
  appliedMinPrice: string;
  appliedMaxPrice: string;
  setMinPrice: (v: string) => void;
  setMaxPrice: (v: string) => void;
  ownershipType: string;
  setOwnershipType: (v: string) => void;
  listingType: string;
  setListingType: (v: string) => void;
  condition: string;
  setCondition: (v: string) => void;
  availability: string;
  setAvailability: (v: string) => void;
  deliveryAvailable: boolean;
  setDeliveryAvailable: (v: boolean) => void;
}) {
  const {
    activeChipsCount,
    clearAllFilters,
    searchInput,
    setSearchInput,
    setQ,
    applyFiltersToUrl,
    division,
    district,
    setDivision,
    setDistrict,
    setLocationModalOpen,
    openSections,
    toggleSection,
    lockedCategory,
    subcategories,
    sourceSection,
    category,
    topCategories,
    allCategories,
    expandedCatIds,
    showAllCategories,
    setShowAllCategories,
    toggleCatExpand,
    setCategory,
    setMobileFiltersOpen,
    minPrice,
    maxPrice,
    appliedMinPrice,
    appliedMaxPrice,
    setMinPrice,
    setMaxPrice,
    ownershipType,
    setOwnershipType,
    listingType,
    setListingType,
    condition,
    setCondition,
    availability,
    setAvailability,
    deliveryAvailable,
    setDeliveryAvailable,
  } = props;
  const { lang, t } = useLanguage();
  const activeChips = { length: activeChipsCount };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
      {/* Cohesive Filter Panel Header */}
      <div className="flex items-center justify-between border-b border-border bg-brand-primary px-4 py-3 text-[#fafafa]">
        <span className="inline-flex items-center gap-2 text-[15px] font-bold">
          <Filter className="h-4 w-4 text-[#d5d6d7]" aria-hidden="true" />
          {t.catalog.filters}
          {activeChips.length > 0 && (
            <span className="rounded-full bg-[#fafafa] px-2 py-0.5 text-[11px] font-extrabold text-[#19191a]">
              {activeChips.length}
            </span>
          )}
        </span>
        {activeChips.length > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#d5d6d7] hover:text-[#fafafa] hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.catalog.clearAll}
          </button>
        )}
      </div>

      <div className="divide-y divide-border text-sm">
        {/* Search (Top) + Location (Directly Below, No Divider) */}
        <div className="space-y-3 p-4">
          <div>
            <label
              htmlFor="sidebar-product-search"
              className="mb-2 block text-[13px] font-bold uppercase tracking-wider text-ink-primary"
            >
              {t.nav.searchBtn}
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-ink-secondary"
                aria-hidden="true"
              />
              <input
                id="sidebar-product-search"
                type="text"
                inputMode="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.nav.searchPlaceholder}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="min-h-[40px] w-full rounded-md border border-border bg-input pl-9 pr-8 text-[13.5px] text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setQ('');
                    applyFiltersToUrl({ q: '' });
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 rounded p-1 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              aria-label={t.catalog.location}
              className="flex min-h-[40px] w-full items-center justify-between rounded-md border border-border bg-input/90 px-3 py-2 text-left transition-colors hover:border-brand-primary"
            >
              <p className="flex min-w-0 items-center gap-1.5 truncate text-[13.5px] font-semibold text-ink-primary">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-primary" aria-hidden="true" />
                <span className="truncate">
                  {division && district
                    ? `${localizeDivision(division, lang)} → ${localizeDistrict(district, lang)}`
                    : (district ? localizeDistrict(district, lang) : '') ||
                      (division ? localizeDivision(division, lang) : '') ||
                      t.nav.allBangladesh}
                </span>
              </p>
              <ChevronRight className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
            </button>
            {(division || district) && (
              <button
                type="button"
                onClick={() => {
                  setDivision('');
                  setDistrict('');
                  applyFiltersToUrl({ division: '', district: '' });
                }}
                className="mt-2 text-[11px] font-semibold text-brand-primary hover:underline"
              >
                {t.catalog.clearLocation}
              </button>
            )}
          </div>
        </div>

        <CatalogCategoryTree
          open={openSections.categories}
          onToggleOpen={() => toggleSection('categories')}
          lockedCategory={lockedCategory}
          subcategories={subcategories}
          sourceSection={sourceSection}
          category={category}
          topCategories={topCategories}
          allCategories={allCategories}
          expandedCatIds={expandedCatIds}
          showAllCategories={showAllCategories}
          setShowAllCategories={setShowAllCategories}
          toggleCatExpand={toggleCatExpand}
          setCategory={setCategory}
          setMobileFiltersOpen={setMobileFiltersOpen}
          applyFiltersToUrl={applyFiltersToUrl}
        />

        <CatalogAttributeFilters
          openSections={openSections}
          toggleSection={toggleSection}
          minPrice={minPrice}
          maxPrice={maxPrice}
          appliedMinPrice={appliedMinPrice}
          appliedMaxPrice={appliedMaxPrice}
          setMinPrice={setMinPrice}
          setMaxPrice={setMaxPrice}
          ownershipType={ownershipType}
          setOwnershipType={setOwnershipType}
          listingType={listingType}
          setListingType={setListingType}
          condition={condition}
          setCondition={setCondition}
          availability={availability}
          setAvailability={setAvailability}
          deliveryAvailable={deliveryAvailable}
          setDeliveryAvailable={setDeliveryAvailable}
          setMobileFiltersOpen={setMobileFiltersOpen}
          applyFiltersToUrl={applyFiltersToUrl}
        />
      </div>
    </div>
  );
}
