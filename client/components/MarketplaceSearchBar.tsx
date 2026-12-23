'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { ChevronDown, MapPin, Search } from 'lucide-react';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { pushLocalSearchHistory, trackEvent } from '@/lib/tracker';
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

  const [query, setQuery] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const submitSearch = (
    term: string,
    locOverride?: { division: string; district: string }
  ) => {
    const clean = term.trim();
    const div = locOverride !== undefined ? locOverride.division : selectedDivision;
    const dist = locOverride !== undefined ? locOverride.district : selectedDistrict;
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
      <div className="space-y-2">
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
            className="flex items-center overflow-hidden rounded border border-border bg-input p-0.5 focus-within:border-brand-primary focus-within:bg-surface"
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
              className="min-h-[38px] w-full bg-transparent px-3 text-xs text-ink-primary placeholder:text-[#545659] focus:outline-none"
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
    <div className="relative z-30 w-full max-w-2xl">
      <div className="flex flex-row items-stretch gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="inline-flex min-h-[42px] max-w-[120px] shrink-0 items-center justify-between gap-1.5 rounded-md border border-[#989a9e]/40 bg-[#fafafa]/10 px-2.5 text-xs font-semibold text-[#fafafa] backdrop-blur-md transition-colors hover:border-[#fafafa]/70 hover:bg-[#fafafa]/15 sm:min-h-[46px] sm:max-w-[195px] sm:gap-2 sm:px-4 sm:text-sm"
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate sm:gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#d5d6d7] sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="truncate">{activeLocationLabel}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#989a9e] sm:h-4 sm:w-4" aria-hidden="true" />
        </button>

        <search className="min-w-0 flex-1">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSearch(query);
            }}
            className="flex min-h-[42px] items-center overflow-hidden rounded-md border border-[#d5d6d7] bg-[#e5e5e6] p-0.5 shadow-xl shadow-black/25 transition-all focus-within:border-[#fafafa] focus-within:ring-2 focus-within:ring-[#d5d6d7]/40 sm:min-h-[46px] sm:p-1"
          >
            <label htmlFor={inputId} className="visually-hidden">
              {t.nav.searchPlaceholder}
            </label>
            <Search className="ml-2 h-3.5 w-3.5 shrink-0 text-[#545659] sm:ml-2.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <input
              id={inputId}
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-[34px] w-full min-w-0 bg-transparent px-2 text-xs font-medium text-[#19191a] placeholder:text-[#545659] focus:outline-none sm:min-h-[36px] sm:px-2.5 sm:text-sm"
            />
            <button
              type="submit"
              aria-label={t.nav.searchBtn}
              className="inline-flex min-h-[34px] shrink-0 items-center rounded bg-[#19191a] px-3 text-[11px] font-bold text-[#fafafa] transition-colors hover:bg-[#404245] sm:min-h-[36px] sm:px-5 sm:text-xs"
            >
              {t.nav.searchBtn}
            </button>
          </form>
        </search>
      </div>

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
