'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Filter, Loader2, X } from 'lucide-react';
import { ApiEnvelope, apiFetch } from '@/lib/api';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { ProductCard } from '@/components/ProductCard';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { EmptySearchIllustration } from '@/components/VectorArt';
import { LocationPickerModal } from '@/components/LocationPickerModal';
import { trackEvent } from '@/lib/tracker';
import { useLanguage } from '@/lib/i18n';
import { CategoryCarousel } from '@/components/CategoryCarousel';
import { buildActiveFilterChips } from '@/components/catalog/catalogHelpers';
import { CatalogFilterSidebar } from '@/components/catalog/CatalogFilterSidebar';
import { CatalogTopBar } from '@/components/catalog/CatalogTopBar';
import { MOTION_EASE } from '@/components/MotionPrimitives';

interface CatalogBrowserProps {
  basePath: string;
  lockedCategory?: CategoryItem;
  subcategories?: CategoryItem[];
  sourceSection?: string;
  heading?: string;
  subheading?: string;
  initialCategories?: CategoryItem[];
  initialProductsPage?: ApiEnvelope<ProductItem[]> | null;
}

const PAGE_SIZE = 20;

export function CatalogBrowser({
  basePath,
  lockedCategory,
  subcategories = [],
  sourceSection = 'catalog',
  heading,
  subheading,
  initialCategories,
  initialProductsPage,
}: CatalogBrowserProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, t } = useLanguage();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const lastCommittedQRef = useRef<string>(searchParams.get('q') || '');
  const [category, setCategory] = useState(
    lockedCategory ? lockedCategory.slug : searchParams.get('category') || ''
  );
  const [division, setDivision] = useState(searchParams.get('division') || '');
  const [district, setDistrict] = useState(searchParams.get('district') || '');
  const [availability, setAvailability] = useState(searchParams.get('availability') || '');
  const [priceType, setPriceType] = useState(searchParams.get('priceType') || '');
  const [ownershipType, setOwnershipType] = useState(searchParams.get('ownershipType') || '');
  const [condition, setCondition] = useState(searchParams.get('condition') || '');
  const [listingType, setListingType] = useState(searchParams.get('listingType') || '');
  const [deliveryAvailable, setDeliveryAvailable] = useState(
    searchParams.get('deliveryAvailable') === 'true'
  );
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [appliedMinPrice, setAppliedMinPrice] = useState(searchParams.get('minPrice') || '');
  const [appliedMaxPrice, setAppliedMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'popularity');

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [showAllCats, setShowAllCats] = useState(false);
  const [expandedCatIds, setExpandedCatIds] = useState<Record<string, boolean>>({});

  const [openSections, setOpenSections] = useState({
    categories: true,
    price: true,
    seller: true,
    listingType: false,
    condition: false,
    availability: false,
    pricing: false,
  });

  useEffect(() => {
    const nextMin = searchParams.get('minPrice') || '';
    const nextMax = searchParams.get('maxPrice') || '';
    const nextQ = searchParams.get('q') || '';
    if (nextQ !== lastCommittedQRef.current) {
      lastCommittedQRef.current = nextQ;
      setQ(nextQ);
      setSearchInput(nextQ);
    }
    setCategory(lockedCategory ? lockedCategory.slug : searchParams.get('category') || '');
    setDivision(searchParams.get('division') || '');
    setDistrict(searchParams.get('district') || '');
    setAvailability(searchParams.get('availability') || '');
    setPriceType(searchParams.get('priceType') || '');
    setOwnershipType(searchParams.get('ownershipType') || '');
    setCondition(searchParams.get('condition') || '');
    setListingType(searchParams.get('listingType') || '');
    setDeliveryAvailable(searchParams.get('deliveryAvailable') === 'true');
    setMinPrice(nextMin);
    setMaxPrice(nextMax);
    setAppliedMinPrice(nextMin);
    setAppliedMaxPrice(nextMax);
    setSort(searchParams.get('sort') || 'popularity');
  }, [searchParams, lockedCategory]);

  // Trailing-edge debounce (500ms) so search fires only after the user finishes typing
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === lastCommittedQRef.current) return;

    const timer = setTimeout(() => {
      lastCommittedQRef.current = trimmed;
      setQ(trimmed);
      const next = new URLSearchParams(searchParams.toString());
      if (trimmed) next.set('q', trimmed);
      else next.delete('q');
      const qs = next.toString();
      router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
    }, 500);

    return () => clearTimeout(timer);
  }, [searchInput, searchParams, basePath, router]);

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'all'],
    queryFn: () =>
      apiFetch<{ categories: CategoryItem[] }>('/categories').then((r) => r.data.categories),
    enabled: !lockedCategory,
    initialData: initialCategories,
  });

  const effectiveCategory = lockedCategory ? lockedCategory.slug : category;

  const baseFilterQuery = useMemo(() => {
    const params = new URLSearchParams({
      ...(q ? { q } : {}),
      ...(effectiveCategory ? { category: effectiveCategory } : {}),
      ...(division ? { division } : {}),
      ...(district ? { district } : {}),
      ...(availability ? { availability } : {}),
      ...(priceType ? { priceType } : {}),
      ...(ownershipType ? { ownershipType } : {}),
      ...(condition ? { condition } : {}),
      ...(listingType ? { listingType } : {}),
      ...(deliveryAvailable ? { deliveryAvailable: 'true' } : {}),
      ...(appliedMinPrice ? { minPrice: appliedMinPrice } : {}),
      ...(appliedMaxPrice ? { maxPrice: appliedMaxPrice } : {}),
      sort,
      limit: String(PAGE_SIZE),
    });
    return params.toString();
  }, [
    q,
    effectiveCategory,
    division,
    district,
    availability,
    priceType,
    ownershipType,
    condition,
    listingType,
    deliveryAvailable,
    appliedMinPrice,
    appliedMaxPrice,
    sort,
  ]);

  const initialQueryRef = useRef<string>(baseFilterQuery);

  const productsQuery = useInfiniteQuery({
    queryKey: ['products', 'public', 'infinite', baseFilterQuery],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      apiFetch<ProductItem[]>(`/products/public?${baseFilterQuery}&page=${pageParam}`),
    initialData:
      initialProductsPage && baseFilterQuery === initialQueryRef.current
        ? {
            pages: [initialProductsPage],
            pageParams: [1],
          }
        : undefined,
    getNextPageParam: (lastPage) => {
      const meta = lastPage.meta;
      if (!meta || meta.page >= meta.totalPages) return undefined;
      return meta.page + 1;
    },
  });

  const products = useMemo(() => {
    const seen = new Set<string>();
    const list: ProductItem[] = [];
    for (const page of productsQuery.data?.pages || []) {
      for (const item of page.data || []) {
        if (!seen.has(item._id)) {
          seen.add(item._id);
          list.push(item);
        }
      }
    }
    return list;
  }, [productsQuery.data]);

  const firstMeta = productsQuery.data?.pages?.[0]?.meta;
  const totalCount = firstMeta?.total ?? 0;

  const applyFiltersToUrl = (overrides: Record<string, string> = {}) => {
    const nextMin = overrides.minPrice !== undefined ? overrides.minPrice : minPrice;
    const nextMax = overrides.maxPrice !== undefined ? overrides.maxPrice : maxPrice;
    setAppliedMinPrice(nextMin);
    setAppliedMaxPrice(nextMax);

    const next = new URLSearchParams({
      ...(q ? { q } : {}),
      ...(!lockedCategory && category ? { category } : {}),
      ...(division ? { division } : {}),
      ...(district ? { district } : {}),
      ...(availability ? { availability } : {}),
      ...(priceType ? { priceType } : {}),
      ...(ownershipType ? { ownershipType } : {}),
      ...(condition ? { condition } : {}),
      ...(listingType ? { listingType } : {}),
      ...(deliveryAvailable ? { deliveryAvailable: 'true' } : {}),
      ...(nextMin ? { minPrice: nextMin } : {}),
      ...(nextMax ? { maxPrice: nextMax } : {}),
      sort,
      ...overrides,
    });
    for (const [k, v] of Array.from(next.entries())) {
      if (!v) next.delete(k);
    }
    const qs = next.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  const clearAllFilters = () => {
    lastCommittedQRef.current = '';
    setQ('');
    setSearchInput('');
    if (!lockedCategory) setCategory('');
    setDivision('');
    setDistrict('');
    setAvailability('');
    setPriceType('');
    setOwnershipType('');
    setCondition('');
    setListingType('');
    setDeliveryAvailable(false);
    setMinPrice('');
    setMaxPrice('');
    setAppliedMinPrice('');
    setAppliedMaxPrice('');
    setSort('popularity');
    router.push(basePath);
  };

  const allCategories = categoriesQuery.data || [];
  const topCategories = allCategories.filter((c) => !c.parentId);

  const selectedCategoryObj = allCategories.find((c) => c.slug === category);

  const activeSubstripCategories = useMemo(() => {
    const activeCatObj = lockedCategory || selectedCategoryObj;
    if (!activeCatObj) return [];
    if (lockedCategory && subcategories.length > 0 && category === lockedCategory.slug) {
      return subcategories;
    }
    return allCategories.filter((c) => String(c.parentId) === String(activeCatObj._id));
  }, [lockedCategory, selectedCategoryObj, subcategories, category, allCategories]);

  const activeChips = buildActiveFilterChips({
    q,
    lockedCategory,
    category,
    selectedCategoryObj,
    division,
    district,
    appliedMinPrice,
    appliedMaxPrice,
    ownershipType,
    listingType,
    condition,
    availability,
    priceType,
    deliveryAvailable,
    lang,
    t,
    setSearchInput,
    setQ,
    setMinPrice,
    setMaxPrice,
    applyFiltersToUrl,
  });

  const toggleCatExpand = (id: string) => {
    setExpandedCatIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };


  const filterSidebar = (
    <CatalogFilterSidebar
      activeChipsCount={activeChips.length}
      clearAllFilters={clearAllFilters}
      searchInput={searchInput}
      setSearchInput={setSearchInput}
      setQ={setQ}
      applyFiltersToUrl={applyFiltersToUrl}
      division={division}
      district={district}
      setDivision={setDivision}
      setDistrict={setDistrict}
      setLocationModalOpen={setLocationModalOpen}
      openSections={openSections}
      toggleSection={toggleSection}
      lockedCategory={lockedCategory}
      subcategories={subcategories}
      sourceSection={sourceSection}
      category={category}
      topCategories={topCategories}
      allCategories={allCategories}
      expandedCatIds={expandedCatIds}
      showAllCategories={showAllCats}
      setShowAllCategories={setShowAllCats}
      toggleCatExpand={toggleCatExpand}
      setCategory={setCategory}
      setMobileFiltersOpen={setMobileFiltersOpen}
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
    />
  );

  const resolvedHeading = heading ?? (q ? `${t.catalog.resultsFor} "${q}"` : t.catalog.catalogTitle);

  return (
    <div className="space-y-5">
      {/* Top results & sort bar */}
      <CatalogTopBar
        resolvedHeading={resolvedHeading}
        subheading={subheading}
        hasMeta={Boolean(firstMeta)}
        totalCount={totalCount}
        q={q}
        sort={sort}
        setSort={setSort}
        activeChips={activeChips}
        clearAllFilters={clearAllFilters}
        setMobileFiltersOpen={setMobileFiltersOpen}
        applyFiltersToUrl={applyFiltersToUrl}
      />

      {/* Main grid: Cohesive Sticky Sidebar + Infinite Product Results */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <aside className="hidden lg:sticky lg:top-20 lg:col-span-3 lg:block">{filterSidebar}</aside>

        <section className="lg:col-span-9" aria-label="Filtered products">
          {activeSubstripCategories.length > 0 && (
            <div className="mb-4">
              <CategoryCarousel
                categories={activeSubstripCategories}
                hideHeader
                variant="catalog"
                onSelectCategory={(cat) => {
                  const parentKey = String((lockedCategory || selectedCategoryObj)?._id || '');
                  setCategory(cat.slug);
                  if (parentKey) {
                    setExpandedCatIds((prev) => ({ ...prev, [parentKey]: true }));
                  }
                  applyFiltersToUrl({ category: cat.slug });
                }}
              />
            </div>
          )}

          {productsQuery.isLoading ? (
            <div className="flex min-h-[320px] items-center justify-center rounded-lg border border-border bg-surface p-10 shadow-sm">
              <LoadingSpinner size="lg" label={lang === 'bn' ? 'পণ্য লোড হচ্ছে...' : 'Loading products...'} />
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-border bg-surface p-10 text-center shadow-sm">
              <EmptySearchIllustration className="h-28 w-28" />
              <p className="mt-4 text-base font-bold text-ink-primary">{t.catalog.noMatchesTitle}</p>
              <p className="mt-1 max-w-md text-xs text-ink-secondary">{t.catalog.noMatchesSub}</p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 rounded-md bg-brand-primary px-5 py-2 text-xs font-bold text-white hover:bg-brand-secondary"
              >
                {t.catalog.resetFilters}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                {products.map((product, idx) => (
                  <ProductCard
                    key={product._id}
                    product={product}
                    index={idx}
                    sourceSection={sourceSection}
                  />
                ))}
              </div>

              {/* Clean Load More / End of List Footer */}
              <div className="mt-8 flex flex-col items-center justify-center py-2">
                {productsQuery.hasNextPage ? (
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={productsQuery.isFetchingNextPage}
                    onClick={() => void productsQuery.fetchNextPage()}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-md bg-brand-primary px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary hover:shadow-md disabled:opacity-60 sm:min-h-[44px] sm:px-8 sm:py-2.5 sm:text-sm"
                  >
                    {productsQuery.isFetchingNextPage && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    {productsQuery.isFetchingNextPage ? t.catalog.loadingMore : t.catalog.loadMore}
                  </motion.button>
                ) : (
                  <div className="flex w-full items-center gap-4">
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                    <span className="text-xs font-medium text-mountain-mist-800">
                      {t.catalog.endOfResults}
                    </span>
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Mobile Filter Drawer (smooth slide from right) */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <motion.div
            key="mobile-filter-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px] lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile product filters"
          >
            <button
              type="button"
              aria-label="Close filters backdrop"
              className="flex-1"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.28, ease: MOTION_EASE }}
              className="h-full w-80 max-w-[88vw] overflow-y-auto bg-input p-4 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
                <span className="flex items-center gap-1.5 text-sm font-bold text-ink-primary">
                  <Filter className="h-4 w-4 text-brand-primary" />
                  {t.catalog.filters}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="rounded p-1.5 hover:bg-surface-warm"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterSidebar}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Location Picker Modal */}
      <LocationPickerModal
        open={locationModalOpen}
        selectedDivision={division}
        selectedDistrict={district}
        onSelect={(selected) => {
          setDivision(selected.division);
          setDistrict(selected.district);
          setLocationModalOpen(false);
          setMobileFiltersOpen(false);
          trackEvent({ eventType: 'filter_applied', metadata: selected });
          applyFiltersToUrl({ division: selected.division, district: selected.district });
        }}
        onClose={() => setLocationModalOpen(false)}
      />
    </div>
  );
}

