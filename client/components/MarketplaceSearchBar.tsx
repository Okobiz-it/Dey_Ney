'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, MapPin, Search } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { getLocalSearchHistory, pushLocalSearchHistory, trackEvent } from '@/lib/tracker';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { LocationPickerModal } from './LocationPickerModal';

interface MarketplaceSearchBarProps {
  variant?: 'hero' | 'compact';
  onAfterNavigate?: () => void;
}

export function MarketplaceSearchBar({
  variant = 'hero',
  onAfterNavigate,
}: MarketplaceSearchBarProps) {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const inputId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<{
    products: Pick<ProductItem, '_id' | 'title' | 'slug' | 'price' | 'priceType'>[];
    categories: Pick<CategoryItem, '_id' | 'name' | 'slug'>[];
  } | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    setRecentSearches(getLocalSearchHistory());
  }, [showDropdown]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<NonNullable<typeof suggestions>>(
          `/products/suggestions?q=${encodeURIComponent(trimmed)}`
        );
        setSuggestions(res.data);
      } catch {
        setSuggestions(null);
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const submitSearch = (
    term: string,
    locOverride?: { division: string; district: string }
  ) => {
    const clean = term.trim();
    const div = locOverride !== undefined ? locOverride.division : selectedDivision;
    const dist = locOverride !== undefined ? locOverride.district : selectedDistrict;
    setShowDropdown(false);
    const params = new URLSearchParams();
    if (clean) {
      pushLocalSearchHistory(clean);
      trackEvent({
        eventType: 'search',
        searchQuery: clean,
        sourceSection: variant === 'hero' ? 'hero_banner' : 'mobile_drawer',
      });
      params.set('q', clean);
    }
    if (div) params.set('division', div);
    if (dist) params.set('district', dist);
    const qs = params.toString();
    onAfterNavigate?.();
    router.push(qs ? `/products?${qs}` : '/products');
  };

  const activeLocationLabel =
    (selectedDistrict ? localizeDistrict(selectedDistrict, lang) : '') ||
    (selectedDivision ? localizeDivision(selectedDivision, lang) : '') ||
    t.nav.allBangladesh;

  if (variant === 'compact') {
    return (
      <div ref={containerRef} className="space-y-2">
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="flex w-full items-center justify-between rounded border border-border bg-surface-warm px-3 py-2 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-primary"
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            <span className="truncate">{activeLocationLabel}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
        </button>

        <search>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSearch(query);
            }}
            className="flex items-center overflow-hidden rounded border border-border bg-background p-0.5 focus-within:border-brand-primary focus-within:bg-surface"
          >
            <label htmlFor={inputId} className="visually-hidden">
              {t.nav.searchPlaceholder}
            </label>
            <input
              id={inputId}
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="min-h-[38px] w-full bg-transparent px-3 text-xs text-ink-primary placeholder:text-ink-secondary focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t.nav.searchBtn}
              className="inline-flex min-h-[36px] shrink-0 items-center rounded bg-brand-primary px-3 text-xs font-semibold text-white"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </search>

        <LocationPickerModal
          open={locationModalOpen}
          selectedDivision={selectedDivision}
          selectedDistrict={selectedDistrict}
          onSelect={(loc) => {
            setSelectedDivision(loc.division);
            setSelectedDistrict(loc.district);
            setLocationModalOpen(false);
            submitSearch(query, loc);
          }}
          onClose={() => setLocationModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative z-30 w-full max-w-2xl">
      <div className="flex flex-row items-stretch gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="inline-flex min-h-[42px] max-w-[120px] shrink-0 items-center justify-between gap-1.5 rounded-md border border-[#ADB5BD]/40 bg-[#F8F9FA]/10 px-2.5 text-xs font-semibold text-[#F8F9FA] backdrop-blur-md transition-colors hover:border-[#F8F9FA]/70 hover:bg-[#F8F9FA]/15 sm:min-h-[46px] sm:max-w-[195px] sm:gap-2 sm:px-4 sm:text-sm"
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate sm:gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#CED4DA] sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="truncate">{activeLocationLabel}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#ADB5BD] sm:h-4 sm:w-4" aria-hidden="true" />
        </button>

        <search className="min-w-0 flex-1">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSearch(query);
            }}
            className="flex min-h-[42px] items-center overflow-hidden rounded-md border border-[#DEE2E6] bg-[#F8F9FA] p-0.5 shadow-xl shadow-black/25 transition-all focus-within:border-[#F8F9FA] focus-within:ring-2 focus-within:ring-[#CED4DA]/40 sm:min-h-[46px] sm:p-1"
          >
            <label htmlFor={inputId} className="visually-hidden">
              {t.nav.searchPlaceholder}
            </label>
            <Search className="ml-2 h-3.5 w-3.5 shrink-0 text-[#6C757D] sm:ml-2.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <input
              id={inputId}
              type="search"
              name="q"
              value={query}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowDropdown(true);
              }}
              placeholder={t.nav.searchPlaceholder}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-[34px] w-full min-w-0 bg-transparent px-2 text-xs font-medium text-[#212529] placeholder:text-[#6C757D] focus:outline-none sm:min-h-[36px] sm:px-2.5 sm:text-sm"
            />
            <button
              type="submit"
              aria-label={t.nav.searchBtn}
              className="inline-flex min-h-[34px] shrink-0 items-center rounded bg-[#212529] px-3 text-[11px] font-bold text-[#F8F9FA] transition-colors hover:bg-[#343A40] sm:min-h-[36px] sm:px-5 sm:text-xs"
            >
              {t.nav.searchBtn}
            </button>
          </form>
        </search>
      </div>

      {showDropdown && (suggestions || recentSearches.length > 0) && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 rounded-md border border-border bg-surface p-3.5 text-left text-ink-primary shadow-2xl">
          {suggestions && (suggestions.categories.length > 0 || suggestions.products.length > 0) ? (
            <div className="space-y-3">
              {suggestions.categories.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                    {t.nav.categories}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.categories.map((c) => (
                      <Link
                        key={c._id}
                        href={`/products?category=${encodeURIComponent(c.slug)}`}
                        onClick={() => setShowDropdown(false)}
                        className="rounded border border-border bg-surface-warm px-2.5 py-1 text-xs font-medium text-ink-primary hover:border-brand-primary hover:text-brand-primary"
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {suggestions.products.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                    {t.nav.products}
                  </p>
                  <ul className="divide-y divide-border">
                    {suggestions.products.map((p) => (
                      <li key={p._id}>
                        <Link
                          href={`/products/${p.slug}`}
                          onClick={() => setShowDropdown(false)}
                          className="flex items-center justify-between px-2 py-2 text-sm text-ink-primary hover:bg-surface-warm hover:text-brand-primary"
                        >
                          <span className="truncate font-medium">{p.title}</span>
                          <span className="ml-3 shrink-0 rounded bg-surface-warm px-2 py-0.5 text-xs font-bold tabular-nums text-ink-primary">
                            {p.priceType === 'on_request'
                              ? t.card.priceOnRequest
                              : p.price === 0
                              ? t.card.giveForFree
                              : `৳${new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-BD', { maximumFractionDigits: 0 }).format(p.price ?? 0)}`}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : recentSearches.length > 0 ? (
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                {t.nav.recentSearches}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      submitSearch(term);
                    }}
                    className="rounded border border-border bg-surface-warm px-2.5 py-1 text-xs font-medium text-ink-primary hover:border-brand-primary hover:text-brand-primary"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      <LocationPickerModal
        open={locationModalOpen}
        selectedDivision={selectedDivision}
        selectedDistrict={selectedDistrict}
        onSelect={(loc) => {
          setSelectedDivision(loc.division);
          setSelectedDistrict(loc.district);
          setLocationModalOpen(false);
          submitSearch(query, loc);
        }}
        onClose={() => setLocationModalOpen(false)}
      />
    </div>
  );
}
