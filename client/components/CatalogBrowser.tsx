'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Filter,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ApiEnvelope, apiFetch } from '@/lib/api';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { ProductCard, ProductCardSkeleton } from '@/components/ProductCard';
import { EmptySearchIllustration } from '@/components/VectorArt';
import { LocationPickerModal } from '@/components/LocationPickerModal';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { trackEvent } from '@/lib/tracker';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';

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

  const pricePresets = [
    { id: 'all', label: t.catalog.allPrices, min: '', max: '' },
    { id: 'under-1000', label: t.catalog.under1000, min: '', max: '1000' },
    { id: '1000-5000', label: t.catalog.range1000_5000, min: '1000', max: '5000' },
    { id: '5000-20000', label: t.catalog.range5000_20000, min: '5000', max: '20000' },
    { id: '20000-50000', label: t.catalog.range20000_50000, min: '20000', max: '50000' },
    { id: 'over-50000', label: t.catalog.over50000, min: '50000', max: '' },
  ];

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const lastSearchThrottleRef = useRef<number>(0);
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
    setQ(nextQ);
    setSearchInput(nextQ);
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

  // Combined leading-edge throttle (450ms) + trailing-edge debounce (280ms) for live sidebar search
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === q) return;

    const commitSearch = (val: string) => {
      lastSearchThrottleRef.current = Date.now();
      setQ(val);
      const next = new URLSearchParams(searchParams.toString());
      if (val) next.set('q', val);
      else next.delete('q');
      const qs = next.toString();
      router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
    };

    const elapsed = Date.now() - lastSearchThrottleRef.current;
    if (elapsed >= 450) {
      commitSearch(trimmed);
      return;
    }

    const timer = setTimeout(() => {
      commitSearch(trimmed);
    }, 280);

    return () => clearTimeout(timer);
  }, [searchInput, q, searchParams, basePath, router]);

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
  const visibleCategories = showAllCats ? topCategories : topCategories.slice(0, 7);

  const selectedCategoryObj = allCategories.find((c) => c.slug === category);

  const activeChips: { label: string; clear: () => void }[] = [];
  if (q) {
    activeChips.push({
      label: lang === 'bn' ? `খোঁজ: "${q}"` : `Search: "${q}"`,
      clear: () => {
        setSearchInput('');
        setQ('');
        applyFiltersToUrl({ q: '' });
      },
    });
  }
  if (!lockedCategory && category) {
    const catName = selectedCategoryObj
      ? lang === 'bn' && selectedCategoryObj.nameBn
        ? selectedCategoryObj.nameBn
        : selectedCategoryObj.name
      : category;
    activeChips.push({
      label: `${t.catalog.categories}: ${catName}`,
      clear: () => applyFiltersToUrl({ category: '' }),
    });
  }
  if (division) {
    activeChips.push({
      label: `${lang === 'bn' ? 'বিভাগ' : 'Division'}: ${localizeDivision(division, lang)}`,
      clear: () => applyFiltersToUrl({ division: '', district: '' }),
    });
  }
  if (district) {
    activeChips.push({
      label: `${lang === 'bn' ? 'জেলা' : 'District'}: ${localizeDistrict(district, lang)}`,
      clear: () => applyFiltersToUrl({ district: '' }),
    });
  }
  if (appliedMinPrice || appliedMaxPrice) {
    const label =
      appliedMinPrice && appliedMaxPrice
        ? `${t.catalog.priceBdt}: ৳${appliedMinPrice} - ৳${appliedMaxPrice}`
        : appliedMinPrice
        ? `${t.catalog.priceBdt}: ৳${appliedMinPrice}+`
        : `${t.catalog.priceBdt}: ≤ ৳${appliedMaxPrice}`;
    activeChips.push({
      label,
      clear: () => {
        setMinPrice('');
        setMaxPrice('');
        applyFiltersToUrl({ minPrice: '', maxPrice: '' });
      },
    });
  }
  if (ownershipType) {
    activeChips.push({
      label: ownershipType === 'admin' ? t.catalog.official : t.catalog.communitySellers,
      clear: () => applyFiltersToUrl({ ownershipType: '' }),
    });
  }
  if (listingType) {
    const typeMap: Record<string, string> = {
      sell: t.catalog.forSale,
      deal: t.catalog.greatDeals,
      donate: t.catalog.giveForFree,
    };
    activeChips.push({
      label: `${t.catalog.listingType}: ${typeMap[listingType] || listingType}`,
      clear: () => applyFiltersToUrl({ listingType: '' }),
    });
  }
  if (condition) {
    const condMap: Record<string, string> = {
      new: t.catalog.condNew,
      like_new: t.catalog.condLikeNew,
      good: t.catalog.condGood,
      fair: t.catalog.condFair,
      used: t.catalog.condUsed,
    };
    activeChips.push({
      label: `${t.catalog.condition}: ${condMap[condition] || condition.replace('_', ' ')}`,
      clear: () => applyFiltersToUrl({ condition: '' }),
    });
  }
  if (availability) {
    const availMap: Record<string, string> = {
      in_stock: t.catalog.inStock,
      made_to_order: t.catalog.madeToOrder,
      out_of_stock: t.catalog.outOfStock,
    };
    activeChips.push({
      label: `${t.catalog.availability}: ${availMap[availability] || availability}`,
      clear: () => applyFiltersToUrl({ availability: '' }),
    });
  }
  if (priceType) {
    const ptMap: Record<string, string> = {
      fixed: t.catalog.fixedPricing,
      starting: t.catalog.startingPricing,
      on_request: t.catalog.onRequestPricing,
    };
    activeChips.push({
      label: ptMap[priceType] || priceType.replace('_', ' '),
      clear: () => applyFiltersToUrl({ priceType: '' }),
    });
  }
  if (deliveryAvailable) {
    activeChips.push({
      label: t.detail.deliveryAvailable,
      clear: () => applyFiltersToUrl({ deliveryAvailable: '' }),
    });
  }

  const toggleCatExpand = (id: string) => {
    setExpandedCatIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filterSidebar = (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
      {/* Cohesive Filter Panel Header */}
      <div className="flex items-center justify-between border-b border-border bg-brand-primary px-4 py-3 text-[#F8F9FA]">
        <span className="inline-flex items-center gap-2 text-[15px] font-bold">
          <Filter className="h-4 w-4 text-[#CED4DA]" aria-hidden="true" />
          {t.catalog.filters}
          {activeChips.length > 0 && (
            <span className="rounded-full bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-extrabold text-[#212529]">
              {activeChips.length}
            </span>
          )}
        </span>
        {activeChips.length > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#CED4DA] hover:text-[#F8F9FA] hover:underline"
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
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.nav.searchPlaceholder}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="min-h-[40px] w-full rounded-md border border-border bg-background pl-9 pr-8 text-[13.5px] text-ink-primary placeholder:text-ink-secondary focus:border-brand-primary focus:bg-surface focus:outline-none"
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
              className="flex min-h-[40px] w-full items-center justify-between rounded-md border border-border bg-background/70 px-3 py-2 text-left transition-colors hover:border-brand-primary"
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

        {/* Categories */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => toggleSection('categories')}
            className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
          >
            <span>{t.catalog.categories}</span>
            {openSections.categories ? (
              <ChevronUp className="h-4 w-4 text-ink-secondary" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          {openSections.categories && (
            <div className="mt-3">
              {lockedCategory ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-brand-primary">
                    <span>
                      {lang === 'bn' && lockedCategory.nameBn
                        ? lockedCategory.nameBn
                        : lockedCategory.name}
                    </span>
                    <Link
                      href="/products"
                      className="font-medium text-ink-secondary hover:text-brand-primary hover:underline"
                    >
                      {t.catalog.allCategories}
                    </Link>
                  </div>
                  {subcategories.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 border-l-2 border-border pl-3">
                      {subcategories.map((sub) => (
                        <li key={sub._id} className="space-y-1">
                          <Link
                            href={`/products?category=${encodeURIComponent(sub.slug)}`}
                            className="block text-xs font-medium text-ink-secondary transition-colors hover:text-brand-primary"
                          >
                            {lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name}
                          </Link>
                          {sub.children && sub.children.length > 0 && (
                            <ul className="space-y-1 border-l border-border pl-2.5">
                              {sub.children.map((child) => (
                                <li key={child._id}>
                                  <Link
                                    href={`/products?category=${encodeURIComponent(child.slug)}`}
                                    className="block text-[11px] text-ink-secondary/90 transition-colors hover:text-brand-primary"
                                  >
                                    {lang === 'bn' && child.nameBn ? child.nameBn : child.name}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="pt-1 text-xs text-ink-secondary">
                      {lang === 'bn' && lockedCategory.nameBn
                        ? lockedCategory.nameBn
                        : lockedCategory.name}
                    </p>
                  )}
                </div>
              ) : (
                <ul className="space-y-1">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setCategory('');
                        setMobileFiltersOpen(false);
                        applyFiltersToUrl({ category: '' });
                      }}
                      className={`w-full rounded px-2.5 py-1.5 text-left text-[13.5px] transition-colors ${
                        !category
                          ? 'bg-surface-warm font-bold text-ink-primary'
                          : 'text-ink-secondary hover:bg-surface-warm hover:text-ink-primary'
                      }`}
                    >
                      {t.catalog.allCategories}
                    </button>
                  </li>
                  {visibleCategories.map((c) => {
                    const subs = allCategories.filter((s) => String(s.parentId) === String(c._id));
                    const isCatActive =
                      category === c.slug ||
                      subs.some(
                        (s) =>
                          category === s.slug ||
                          allCategories.some(
                            (gc) => String(gc.parentId) === String(s._id) && category === gc.slug
                          )
                      );
                    const isExpanded = expandedCatIds[c._id] ?? isCatActive;

                    return (
                      <li key={c._id} className="space-y-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCategory(c.slug);
                              setMobileFiltersOpen(false);
                              trackEvent({
                                eventType: 'filter_applied',
                                categoryId: c._id,
                                sourceSection,
                              });
                              applyFiltersToUrl({ category: c.slug });
                            }}
                            className={`flex-1 rounded px-2.5 py-1.5 text-left text-[13.5px] transition-colors ${
                              category === c.slug
                                ? 'bg-surface-warm font-bold text-ink-primary'
                                : 'text-ink-secondary hover:bg-surface-warm hover:text-ink-primary'
                            }`}
                          >
                            {lang === 'bn' && c.nameBn ? c.nameBn : c.name}
                          </button>
                          {subs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleCatExpand(c._id)}
                              aria-label={isExpanded ? 'Collapse subcategories' : 'Expand subcategories'}
                              className="rounded p-1 text-ink-secondary hover:bg-surface-warm hover:text-brand-primary"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>

                        {subs.length > 0 && isExpanded && (
                          <ul className="ml-2.5 space-y-1 border-l border-border pl-2">
                            {subs.map((sub) => {
                              const childCats = allCategories.filter(
                                (gc) => String(gc.parentId) === String(sub._id)
                              );
                              const isSubActive =
                                category === sub.slug || childCats.some((gc) => category === gc.slug);
                              const isSubExpanded = expandedCatIds[sub._id] ?? isSubActive;

                              return (
                                <li key={sub._id} className="space-y-1">
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCategory(sub.slug);
                                        setMobileFiltersOpen(false);
                                        trackEvent({
                                          eventType: 'filter_applied',
                                          categoryId: sub._id,
                                          sourceSection,
                                        });
                                        applyFiltersToUrl({ category: sub.slug });
                                      }}
                                      className={`flex-1 rounded px-2 py-1 text-left text-[13px] transition-colors ${
                                        category === sub.slug
                                          ? 'bg-surface-warm font-bold text-ink-primary'
                                          : 'text-ink-secondary hover:bg-surface-warm hover:text-ink-primary'
                                      }`}
                                    >
                                      {lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name}
                                    </button>
                                    {childCats.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => toggleCatExpand(sub._id)}
                                        aria-label={
                                          isSubExpanded
                                            ? 'Collapse child categories'
                                            : 'Expand child categories'
                                        }
                                        className="rounded p-0.5 text-ink-secondary hover:bg-surface-warm hover:text-brand-primary"
                                      >
                                        {isSubExpanded ? (
                                          <ChevronUp className="h-3 w-3" />
                                        ) : (
                                          <ChevronDown className="h-3 w-3" />
                                        )}
                                      </button>
                                    )}
                                  </div>

                                  {childCats.length > 0 && isSubExpanded && (
                                    <ul className="ml-2 space-y-0.5 border-l border-border pl-2">
                                      {childCats.map((gc) => (
                                        <li key={gc._id}>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setCategory(gc.slug);
                                              setMobileFiltersOpen(false);
                                              trackEvent({
                                                eventType: 'filter_applied',
                                                categoryId: gc._id,
                                                sourceSection,
                                              });
                                              applyFiltersToUrl({ category: gc.slug });
                                            }}
                                            className={`w-full rounded px-2 py-1 text-left text-xs transition-colors ${
                                              category === gc.slug
                                                ? 'bg-surface-warm font-bold text-ink-primary'
                                                : 'text-ink-secondary/90 hover:bg-surface-warm hover:text-ink-primary'
                                            }`}
                                          >
                                            {lang === 'bn' && gc.nameBn ? gc.nameBn : gc.name}
                                          </button>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                  {topCategories.length > 7 && (
                    <li className="pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAllCats((v) => !v)}
                        className="px-2.5 text-xs font-semibold text-brand-primary hover:underline"
                      >
                        {showAllCats
                          ? t.catalog.showLess
                          : `${t.catalog.showAllPrefix} (${topCategories.length})`}
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Price Range */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => toggleSection('price')}
            className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
          >
            <span>{t.catalog.priceBdt}</span>
            {openSections.price ? (
              <ChevronUp className="h-4 w-4 text-ink-secondary" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          {openSections.price && (
            <div className="mt-3 space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setMobileFiltersOpen(false);
                  applyFiltersToUrl({ minPrice, maxPrice });
                }}
                className="space-y-2.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    aria-label="Minimum price in BDT"
                    placeholder={t.catalog.minPlaceholder}
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="min-h-[36px] w-full rounded border border-border bg-background px-2.5 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <span className="text-xs text-ink-secondary">-</span>
                  <input
                    type="number"
                    min={0}
                    aria-label="Maximum price in BDT"
                    placeholder={t.catalog.maxPlaceholder}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="min-h-[36px] w-full rounded border border-border bg-background px-2.5 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setMinPrice('');
                      setMaxPrice('');
                      applyFiltersToUrl({ minPrice: '', maxPrice: '' });
                    }}
                    className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary hover:text-ink-primary"
                  >
                    {t.catalog.clear}
                  </button>
                  <button
                    type="submit"
                    className="rounded bg-brand-primary px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-brand-secondary"
                  >
                    {t.catalog.apply}
                  </button>
                </div>
              </form>

              <div className="space-y-1.5 border-t border-border pt-2.5">
                {pricePresets.map((preset) => {
                  const checked = appliedMinPrice === preset.min && appliedMaxPrice === preset.max;
                  return (
                    <label
                      key={preset.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[13.5px] text-ink-secondary hover:bg-surface-warm/60 hover:text-ink-primary"
                    >
                      <input
                        type="radio"
                        name="price-preset"
                        checked={checked}
                        onChange={() => {
                          setMinPrice(preset.min);
                          setMaxPrice(preset.max);
                          setMobileFiltersOpen(false);
                          applyFiltersToUrl({ minPrice: preset.min, maxPrice: preset.max });
                        }}
                        className="h-4 w-4 accent-brand-primary"
                      />
                      <span className={checked ? 'font-semibold text-ink-primary' : ''}>
                        {preset.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Seller Type */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => toggleSection('seller')}
            className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
          >
            <span>{t.catalog.sellerType}</span>
            {openSections.seller ? (
              <ChevronUp className="h-4 w-4 text-ink-secondary" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          {openSections.seller && (
            <div className="mt-2.5 space-y-1.5">
              {[
                { value: '', label: t.catalog.allSellers },
                { value: 'admin', label: t.catalog.official },
                { value: 'vendor', label: t.catalog.communitySellers },
              ].map((opt) => (
                <label
                  key={opt.value || 'all'}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[13.5px] text-ink-secondary hover:bg-surface-warm/60 hover:text-ink-primary"
                >
                  <input
                    type="radio"
                    name="seller-type"
                    checked={ownershipType === opt.value}
                    onChange={() => {
                      setOwnershipType(opt.value);
                      setMobileFiltersOpen(false);
                      applyFiltersToUrl({ ownershipType: opt.value });
                    }}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className={ownershipType === opt.value ? 'font-semibold text-ink-primary' : ''}>
                    {opt.label}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Listing Type (Collapsed by default) */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => toggleSection('listingType')}
            className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
          >
            <span className="inline-flex items-center gap-1.5">
              {t.catalog.listingType}
              {listingType && <span className="h-1.5 w-1.5 rounded-full bg-brand-primary" />}
            </span>
            {openSections.listingType ? (
              <ChevronUp className="h-4 w-4 text-ink-secondary" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          {openSections.listingType && (
            <div className="mt-2.5 space-y-1.5">
              {[
                { value: '', label: t.catalog.allListings },
                { value: 'sell', label: t.catalog.forSale },
                { value: 'deal', label: t.catalog.greatDeals },
                { value: 'donate', label: t.catalog.giveForFree },
              ].map((opt) => (
                <label
                  key={opt.value || 'all-lt'}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[13.5px] text-ink-secondary hover:bg-surface-warm/60 hover:text-ink-primary"
                >
                  <input
                    type="radio"
                    name="listing-type"
                    checked={listingType === opt.value}
                    onChange={() => {
                      setListingType(opt.value);
                      setMobileFiltersOpen(false);
                      applyFiltersToUrl({ listingType: opt.value });
                    }}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className={listingType === opt.value ? 'font-semibold text-ink-primary' : ''}>
                    {opt.label}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Condition (Collapsed by default) */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => toggleSection('condition')}
            className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
          >
            <span className="inline-flex items-center gap-1.5">
              {t.catalog.condition}
              {condition && <span className="h-1.5 w-1.5 rounded-full bg-brand-primary" />}
            </span>
            {openSections.condition ? (
              <ChevronUp className="h-4 w-4 text-ink-secondary" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          {openSections.condition && (
            <div className="mt-2.5 space-y-1.5">
              {[
                { value: '', label: t.catalog.anyCondition },
                { value: 'new', label: t.catalog.condNew },
                { value: 'like_new', label: t.catalog.condLikeNew },
                { value: 'good', label: t.catalog.condGood },
                { value: 'fair', label: t.catalog.condFair },
                { value: 'used', label: t.catalog.condUsed },
              ].map((opt) => (
                <label
                  key={opt.value || 'any-cond'}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[13.5px] text-ink-secondary hover:bg-surface-warm/60 hover:text-ink-primary"
                >
                  <input
                    type="radio"
                    name="condition-filter"
                    checked={condition === opt.value}
                    onChange={() => {
                      setCondition(opt.value);
                      setMobileFiltersOpen(false);
                      applyFiltersToUrl({ condition: opt.value });
                    }}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className={condition === opt.value ? 'font-semibold text-ink-primary' : ''}>
                    {opt.label}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Availability */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => toggleSection('availability')}
            className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
          >
            <span className="inline-flex items-center gap-1.5">
              {t.catalog.availability}
              {availability && <span className="h-1.5 w-1.5 rounded-full bg-brand-primary" />}
            </span>
            {openSections.availability ? (
              <ChevronUp className="h-4 w-4 text-ink-secondary" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          {openSections.availability && (
            <div className="mt-2.5 space-y-1.5">
              {[
                { value: '', label: t.catalog.anyAvailability },
                { value: 'in_stock', label: t.catalog.inStock },
                { value: 'made_to_order', label: t.catalog.madeToOrder },
                { value: 'out_of_stock', label: t.catalog.outOfStock },
              ].map((opt) => (
                <label
                  key={opt.value || 'any'}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[13.5px] text-ink-secondary hover:bg-surface-warm/60 hover:text-ink-primary"
                >
                  <input
                    type="radio"
                    name="availability-filter"
                    checked={availability === opt.value}
                    onChange={() => {
                      setAvailability(opt.value);
                      setMobileFiltersOpen(false);
                      applyFiltersToUrl({ availability: opt.value });
                    }}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className={availability === opt.value ? 'font-semibold text-ink-primary' : ''}>
                    {opt.label}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Delivery */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => toggleSection('pricing')}
            className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
          >
            <span className="inline-flex items-center gap-1.5">
              {t.catalog.pricingDelivery}
              {deliveryAvailable && (
                <span className="h-1.5 w-1.5 rounded-full bg-brand-primary" />
              )}
            </span>
            {openSections.pricing ? (
              <ChevronUp className="h-4 w-4 text-ink-secondary" />
            ) : (
              <ChevronDown className="h-4 w-4 text-ink-secondary" />
            )}
          </button>

          {openSections.pricing && (
            <div className="mt-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-[13.5px] font-medium text-ink-primary">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDeliveryAvailable(checked);
                    setMobileFiltersOpen(false);
                    applyFiltersToUrl({ deliveryAvailable: checked ? 'true' : '' });
                  }}
                  className="h-4 w-4 rounded accent-brand-primary"
                />
                <span>{t.catalog.deliveryOnly}</span>
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const resolvedHeading = heading ?? (q ? `${t.catalog.resultsFor} "${q}"` : t.catalog.catalogTitle);

  return (
    <div className="space-y-5">
      {/* Top results & sort bar */}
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
              {firstMeta
                ? `${totalCount}${lang === 'bn' ? '' : ' '}${t.catalog.listingsAvailable}`
                : t.catalog.loadingListings}
            </p>
          </div>

          <div className="flex items-center gap-2">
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
              className="w-40 sm:w-52"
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

      {/* Main grid: Cohesive Sticky Sidebar + Infinite Product Results */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <aside className="hidden lg:sticky lg:top-20 lg:col-span-3 lg:block">{filterSidebar}</aside>

        <section className="lg:col-span-9" aria-label="Filtered products">
          {productsQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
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
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-3">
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
                    <span className="text-xs font-medium text-ink-secondary">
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

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile product filters"
        >
          <div className="h-full w-80 max-w-[88vw] overflow-y-auto bg-background p-4 shadow-xl">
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
          </div>
        </div>
      )}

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
