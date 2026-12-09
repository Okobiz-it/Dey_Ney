'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, MapPin, Menu, Search, ShieldCheck, Tag, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { getLocalSearchHistory, pushLocalSearchHistory, trackEvent } from '@/lib/tracker';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { useMarketplaceUi } from './Providers';
import { LocationPickerModal } from './LocationPickerModal';

export function Header({ categories }: { categories: CategoryItem[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const { openPrivacy } = useMarketplaceUi();
  const { lang, setLang, t } = useLanguage();

  const navLinks = [
    { href: '/', label: t.nav.home },
    { href: '/products', label: t.nav.shop },
    { href: '/sell', label: t.nav.sell },
    { href: '/products?listingType=deal&sort=discount', label: t.nav.deals },
    { href: '/sell?listingType=donate', label: t.nav.donate },
  ];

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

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
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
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
      trackEvent({ eventType: 'search', searchQuery: clean, sourceSection: 'header' });
      params.set('q', clean);
    }
    if (div) params.set('division', div);
    if (dist) params.set('district', dist);
    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : '/products');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface shadow-sm">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded bg-brand-primary px-3.5 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Top Navigation & Brand Row */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded border border-border bg-background text-ink-primary transition-colors hover:border-brand-primary lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link href="/" className="group flex items-center">
            <img
              src="/images/deyney-logo.png"
              alt="DeyNey — Buy. Sell. Share. Care."
              className="h-11 w-auto object-contain sm:h-12"
            />
          </Link>
        </div>

        {/* Center Top Nav Links (Desktop) */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-5 lg:flex">
          {navLinks.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap text-sm font-semibold transition-colors ${
                  active ? 'text-brand-primary' : 'text-ink-secondary hover:text-brand-primary'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Location + Search + Language Switch + Sell CTA */}
        <div className="flex items-center gap-2">
          <div ref={searchContainerRef} className="relative hidden md:flex md:items-center md:gap-1.5">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded border border-border bg-surface-warm px-2.5 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-primary"
            >
              <MapPin className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              <span className="max-w-[110px] truncate">
                {(selectedDistrict ? localizeDistrict(selectedDistrict, lang) : '') ||
                  (selectedDivision ? localizeDivision(selectedDivision, lang) : '') ||
                  t.nav.allBangladesh}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
            </button>

            <search>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitSearch(query);
                }}
                className="flex items-center overflow-hidden rounded border border-border bg-background p-0.5 transition-all focus-within:border-brand-primary focus-within:bg-surface"
              >
                <label htmlFor="desktop-marketplace-search" className="visually-hidden">
                  {t.nav.searchPlaceholder}
                </label>
                <Search className="ml-2.5 h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
                <input
                  id="desktop-marketplace-search"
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
                  className="min-h-[34px] w-36 bg-transparent px-2 text-xs text-ink-primary placeholder:text-ink-secondary focus:outline-none xl:w-48"
                />
                <button
                  type="submit"
                  aria-label={t.nav.searchBtn}
                  className="inline-flex min-h-[34px] items-center rounded bg-brand-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-secondary"
                >
                  {t.nav.searchBtn}
                </button>
              </form>
            </search>

            {showDropdown && (suggestions || recentSearches.length > 0) && (
              <div className="absolute left-0 right-0 top-full z-50 mt-1.5 rounded border border-border bg-surface p-3.5 shadow-xl">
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
                              href={`/categories/${c.slug}`}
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
                                <span className="ml-3 shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-xs font-bold tabular-nums text-brand-primary">
                                  {p.priceType === 'on_request'
                                    ? t.card.priceOnRequest
                                    : p.price === 0
                                    ? t.card.giveForFree
                                    : `৳${p.price}`}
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
          </div>

          {/* Bangla / English Tab Switch (Default: Bangla) */}
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex shrink-0 items-center rounded border border-border bg-surface-warm p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang('bn')}
              aria-pressed={lang === 'bn'}
              className={`rounded px-2.5 py-1.5 text-xs font-bold transition-colors ${
                lang === 'bn'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`rounded px-2.5 py-1.5 text-xs font-bold transition-colors ${
                lang === 'en'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              EN
            </button>
          </div>

          <Link
            href="/sell"
            className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded bg-brand-primary px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary sm:inline-flex"
          >
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            {t.nav.sellProductsBtn}
          </Link>
        </div>
      </div>

      {/* Mobile Search bar */}
      <div className="border-t border-border px-4 py-2 md:hidden">
        <search>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSearch(query);
            }}
            className="flex items-center overflow-hidden rounded border border-border bg-background p-0.5"
          >
            <label htmlFor="mobile-marketplace-search" className="visually-hidden">
              {t.nav.searchPlaceholder}
            </label>
            <input
              id="mobile-marketplace-search"
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="min-h-[38px] w-full bg-transparent px-3 text-sm focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t.nav.searchBtn}
              className="min-h-[38px] rounded bg-brand-primary px-3.5 text-white"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </search>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col bg-surface p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <img src="/images/deyney-logo.png" alt="DeyNey" className="h-8 w-auto object-contain" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded p-1.5 hover:bg-surface-warm"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-1.5 overflow-y-auto text-sm">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded px-3 py-2 font-semibold text-ink-primary hover:bg-surface-warm"
                >
                  {item.label}
                </Link>
              ))}

              <p className="px-3 pt-4 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                {t.nav.categories}
              </p>
              {categories.map((cat) => (
                <Link
                  key={cat._id}
                  href={`/categories/${cat.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded px-3 py-2 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                >
                  {lang === 'bn' && cat.nameBn ? cat.nameBn : cat.name}
                </Link>
              ))}

              <div className="border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openPrivacy();
                  }}
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs font-medium text-ink-secondary hover:bg-surface-warm"
                >
                  <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  {t.nav.privacySettings}
                </button>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close drawer backdrop"
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
          />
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
    </header>
  );
}
