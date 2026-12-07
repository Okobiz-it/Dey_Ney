'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Filter,
  MapPin,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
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
}

export function CatalogBrowser({
  basePath,
  lockedCategory,
  subcategories = [],
  sourceSection = 'catalog',
  heading,
  subheading,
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
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [showAllCats, setShowAllCats] = useState(false);
  const [expandedCatIds, setExpandedCatIds] = useState<Record<string, boolean>>({});

  const [openSections, setOpenSections] = useState({
    price: true,
    seller: true,
    condition: false,
    listingType: false,
    availability: false,
    pricing: false,
  });

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory(lockedCategory ? lockedCategory.slug : searchParams.get('category') || '');
    setDivision(searchParams.get('division') || '');
    setDistrict(searchParams.get('district') || '');
    setAvailability(searchParams.get('availability') || '');
    setPriceType(searchParams.get('priceType') || '');
    setOwnershipType(searchParams.get('ownershipType') || '');
    setCondition(searchParams.get('condition') || '');
    setListingType(searchParams.get('listingType') || '');
    setDeliveryAvailable(searchParams.get('deliveryAvailable') === 'true');
    setMinPrice(searchParams.get('minPrice') || '');
    setMaxPrice(searchParams.get('maxPrice') || '');
    setSort(searchParams.get('sort') || 'newest');
    setPage(Number(searchParams.get('page')) || 1);
  }, [searchParams, lockedCategory]);

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'all'],
    queryFn: () =>
      apiFetch<{ categories: CategoryItem[] }>('/categories').then((r) => r.data.categories),
    enabled: !lockedCategory,
  });

  const effectiveCategory = lockedCategory ? lockedCategory.slug : category;

  const queryString = new URLSearchParams({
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
    ...(minPrice ? { minPrice } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    sort,
    page: String(page),
    limit: '20',
  }).toString();

  const productsQuery = useQuery({
    queryKey: ['products', 'public', queryString],
    queryFn: () => apiFetch<ProductItem[]>(`/products/public?${queryString}`),
  });

  const applyFiltersToUrl = (overrides: Record<string, string> = {}) => {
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
      ...(minPrice ? { minPrice } : {}),
      ...(maxPrice ? { maxPrice } : {}),
      sort,
      page: '1',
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
    setSort('newest');
    router.push(basePath);
  };

  const activeChips: { label: string; clear: () => void }[] = [];
  if (q) {
    activeChips.push({
      label: lang === 'bn' ? `খোঁজ: "${q}"` : `Search: "${q}"`,
      clear: () => applyFiltersToUrl({ q: '' }),
    });
  }
  if (!lockedCategory && category) {
    activeChips.push({
      label: `${t.catalog.categories}: ${category}`,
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
  if (minPrice || maxPrice) {
    const label =
      minPrice && maxPrice
        ? `${t.catalog.priceBdt}: ৳${minPrice} - ৳${maxPrice}`
        : minPrice
        ? `${t.catalog.priceBdt}: ৳${minPrice}+`
        : `${t.catalog.priceBdt}: ≤ ৳${maxPrice}`;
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

  const allCategories = categoriesQuery.data || [];
  const topCategories = allCategories.filter((c) => !c.parentId);
  const visibleCategories = showAllCats ? topCategories : topCategories.slice(0, 7);

  const toggleCatExpand = (id: string) => {
    setExpandedCatIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filterSidebar = (
    <div className="space-y-3 text-sm">
      {/* Categories box (Bikroy style) */}
      <div className="overflow-hidden rounded border border-border bg-surface">
        <div className="bg-brand-primary px-4 py-2.5 text-sm font-bold text-white">
          {t.catalog.categories}
        </div>
        <div className="p-3.5">
          {lockedCategory ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-brand-primary">
                <span>{lang === 'bn' && lockedCategory.nameBn ? lockedCategory.nameBn : lockedCategory.name}</span>
                <Link href="/products" className="font-medium text-ink-secondary hover:text-brand-primary hover:underline">
                  {t.catalog.allCategories}
                </Link>
              </div>
              {subcategories.length > 0 ? (
                <ul className="mt-2 space-y-1.5 border-l-2 border-border pl-3">
                  {subcategories.map((sub) => (
                    <li key={sub._id} className="space-y-1">
                      <Link
                        href={`/categories/${sub.slug}`}
                        className="block text-xs font-medium text-ink-secondary transition-colors hover:text-brand-primary"
                      >
                        {lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name}
                      </Link>
                      {sub.children && sub.children.length > 0 && (
                        <ul className="space-y-1 border-l border-border pl-2.5">
                          {sub.children.map((child) => (
                            <li key={child._id}>
                              <Link
                                href={`/categories/${child.slug}`}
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
                  {lang === 'bn' && lockedCategory.nameBn ? lockedCategory.nameBn : lockedCategory.name}
                </p>
              )}
            </div>
          ) : (
            <ul className="space-y-1.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('');
                    applyFiltersToUrl({ category: '' });
                  }}
                  className={`w-full rounded px-2 py-1 text-left text-xs transition-colors ${
                    !category
                      ? 'bg-emerald-50 font-bold text-brand-primary'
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
                          trackEvent({ eventType: 'filter_applied', categoryId: c.slug, sourceSection });
                          applyFiltersToUrl({ category: c.slug });
                        }}
                        className={`flex-1 rounded px-2 py-1 text-left text-xs transition-colors ${
                          category === c.slug
                            ? 'bg-emerald-50 font-bold text-brand-primary'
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
                                    trackEvent({
                                      eventType: 'filter_applied',
                                      categoryId: sub.slug,
                                      sourceSection,
                                    });
                                    applyFiltersToUrl({ category: sub.slug });
                                  }}
                                  className={`flex-1 rounded px-2 py-0.5 text-left text-[11px] transition-colors ${
                                    category === sub.slug
                                      ? 'bg-emerald-50 font-bold text-brand-primary'
                                      : 'text-ink-secondary hover:bg-surface-warm hover:text-ink-primary'
                                  }`}
                                >
                                  {lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name}
                                </button>
                                {childCats.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => toggleCatExpand(sub._id)}
                                    aria-label={isSubExpanded ? 'Collapse child categories' : 'Expand child categories'}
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
                                          trackEvent({
                                            eventType: 'filter_applied',
                                            categoryId: gc.slug,
                                            sourceSection,
                                          });
                                          applyFiltersToUrl({ category: gc.slug });
                                        }}
                                        className={`w-full rounded px-2 py-0.5 text-left text-[11px] transition-colors ${
                                          category === gc.slug
                                            ? 'bg-emerald-50 font-bold text-brand-primary'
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
                    className="px-2 text-xs font-semibold text-brand-primary hover:underline"
                  >
                    {showAllCats ? t.catalog.showLess : `${t.catalog.showAllPrefix} (${topCategories.length})`}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* Location selector card (Bikroy style) */}
      <div className="rounded border border-border bg-surface p-3.5">
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-xs font-bold text-ink-primary">{t.catalog.location}</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-secondary">
              <MapPin className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              {division && district
                ? `${localizeDivision(division, lang)} → ${localizeDistrict(district, lang)}`
                : (district ? localizeDistrict(district, lang) : '') ||
                  (division ? localizeDivision(division, lang) : '') ||
                  t.nav.allBangladesh}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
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

      {/* Price, BDT card */}
      <div className="rounded border border-border bg-surface p-3.5">
        <button
          type="button"
          onClick={() => toggleSection('price')}
          className="flex w-full items-center justify-between text-xs font-bold text-ink-primary"
        >
          <span>{t.catalog.priceBdt}</span>
          {openSections.price ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {openSections.price && (
          <div className="mt-3 space-y-3">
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

            <div className="space-y-1.5">
              {pricePresets.map((preset) => {
                const checked = minPrice === preset.min && maxPrice === preset.max;
                return (
                  <label
                    key={preset.id}
                    className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary hover:text-ink-primary"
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
                      className="h-3.5 w-3.5 accent-brand-primary"
                    />
                    <span>{preset.label}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2.5">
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
                type="button"
                onClick={() => {
                  setMobileFiltersOpen(false);
                  applyFiltersToUrl();
                }}
                className="rounded bg-brand-primary px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-brand-secondary"
              >
                {t.catalog.apply}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Seller Verification card */}
      <div className="rounded border border-border bg-surface p-3.5">
        <button
          type="button"
          onClick={() => toggleSection('seller')}
          className="flex w-full items-center justify-between text-xs font-bold text-ink-primary"
        >
          <span>{t.catalog.sellerType}</span>
          {openSections.seller ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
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
                className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary hover:text-ink-primary"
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
                  className="h-3.5 w-3.5 accent-brand-primary"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Listing Type card */}
      <div className="rounded border border-border bg-surface p-3.5">
        <button
          type="button"
          onClick={() => toggleSection('listingType')}
          className="flex w-full items-center justify-between text-xs font-bold text-ink-primary"
        >
          <span>{t.catalog.listingType}</span>
          {openSections.listingType ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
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
                className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary hover:text-ink-primary"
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
                  className="h-3.5 w-3.5 accent-brand-primary"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Product Condition card */}
      <div className="rounded border border-border bg-surface p-3.5">
        <button
          type="button"
          onClick={() => toggleSection('condition')}
          className="flex w-full items-center justify-between text-xs font-bold text-ink-primary"
        >
          <span>{t.catalog.condition}</span>
          {openSections.condition ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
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
                className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary hover:text-ink-primary"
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
                  className="h-3.5 w-3.5 accent-brand-primary"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Availability card */}
      <div className="rounded border border-border bg-surface p-3.5">
        <button
          type="button"
          onClick={() => toggleSection('availability')}
          className="flex w-full items-center justify-between text-xs font-bold text-ink-primary"
        >
          <span>{t.catalog.availability}</span>
          {openSections.availability ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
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
                className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary hover:text-ink-primary"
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
                  className="h-3.5 w-3.5 accent-brand-primary"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Pricing Type & Delivery */}
      <div className="rounded border border-border bg-surface p-3.5">
        <button
          type="button"
          onClick={() => toggleSection('pricing')}
          className="flex w-full items-center justify-between text-xs font-bold text-ink-primary"
        >
          <span>{t.catalog.pricingDelivery}</span>
          {openSections.pricing ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {openSections.pricing && (
          <div className="mt-2.5 space-y-2">
            <div className="space-y-1.5">
              {[
                { value: '', label: t.catalog.allPricingTypes },
                { value: 'fixed', label: t.catalog.fixedPricing },
                { value: 'starting', label: t.catalog.startingPricing },
                { value: 'on_request', label: t.catalog.onRequestPricing },
              ].map((opt) => (
                <label
                  key={opt.value || 'all-pt'}
                  className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary hover:text-ink-primary"
                >
                  <input
                    type="radio"
                    name="pricetype-filter"
                    checked={priceType === opt.value}
                    onChange={() => {
                      setPriceType(opt.value);
                      setMobileFiltersOpen(false);
                      applyFiltersToUrl({ priceType: opt.value });
                    }}
                    className="h-3.5 w-3.5 accent-brand-primary"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2 border-t border-border pt-2.5 text-xs font-medium text-ink-primary">
              <input
                type="checkbox"
                checked={deliveryAvailable}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setDeliveryAvailable(checked);
                  setMobileFiltersOpen(false);
                  applyFiltersToUrl({ deliveryAvailable: checked ? 'true' : '' });
                }}
                className="h-3.5 w-3.5 rounded accent-brand-primary"
              />
              <span>{t.catalog.deliveryOnly}</span>
            </label>
          </div>
        )}
      </div>
    </div>
  );

  const meta = productsQuery.data?.meta;

  return (
    <div className="space-y-5">
      {/* Top results & sort bar */}
      <div className="rounded border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {heading && <h1 className="text-xl font-bold text-ink-primary sm:text-2xl">{heading}</h1>}
            <p className="text-xs text-ink-secondary sm:text-sm">
              {subheading ? `${subheading} · ` : ''}
              {meta
                ? `${meta.total}${lang === 'bn' ? '' : ' '}${t.catalog.listingsAvailable}`
                : t.catalog.loadingListings}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-border bg-surface-warm px-3 text-xs font-semibold text-ink-primary lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              {t.catalog.filters}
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
              className="w-44 sm:w-48"
              buttonClassName="min-h-[38px] bg-background text-xs font-medium sm:text-sm"
              options={[
                { value: 'newest', label: t.catalog.sortNewest },
                { value: 'popularity', label: t.catalog.sortPopular },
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
                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-brand-primary hover:bg-emerald-100"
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

      {/* Main grid: Sidebar + Results */}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">{filterSidebar}</aside>

        <section className="lg:col-span-9" aria-label="Filtered products">
          {productsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : (productsQuery.data?.data || []).length === 0 ? (
            <div className="flex flex-col items-center rounded border border-border bg-surface p-10 text-center">
              <EmptySearchIllustration className="h-28 w-28" />
              <p className="mt-4 text-base font-bold text-ink-primary">{t.catalog.noMatchesTitle}</p>
              <p className="mt-1 max-w-md text-xs text-ink-secondary">
                {t.catalog.noMatchesSub}
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 rounded bg-brand-primary px-5 py-2 text-xs font-semibold text-white hover:bg-brand-secondary"
              >
                {t.catalog.resetFilters}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {(productsQuery.data?.data || []).map((product) => (
                  <ProductCard key={product._id} product={product} sourceSection={sourceSection} />
                ))}
              </div>

              {meta && meta.totalPages > 1 && (
                <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => applyFiltersToUrl({ page: String(page - 1) })}
                    className="min-h-[38px] rounded border border-border bg-surface px-4 text-xs font-medium disabled:opacity-40"
                  >
                    {t.catalog.prev}
                  </button>
                  <span className="px-3 text-xs text-ink-secondary">
                    {t.catalog.pageLabel} {meta.page} {t.catalog.ofLabel} {meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= meta.totalPages}
                    onClick={() => applyFiltersToUrl({ page: String(page + 1) })}
                    className="min-h-[38px] rounded border border-border bg-surface px-4 text-xs font-medium disabled:opacity-40"
                  >
                    {t.catalog.next}
                  </button>
                </nav>
              )}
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
