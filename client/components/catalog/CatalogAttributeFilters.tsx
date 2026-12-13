'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';

export function CatalogAttributeFilters(props: {
  openSections: {
    price: boolean;
    seller: boolean;
    listingType: boolean;
    condition: boolean;
    availability: boolean;
    pricing: boolean;
  };
  toggleSection: (key: 'price' | 'seller' | 'listingType' | 'condition' | 'availability' | 'pricing') => void;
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
  setMobileFiltersOpen: (v: boolean) => void;
  applyFiltersToUrl: (patch: Record<string, string>) => void;
}) {
  const {
    openSections,
    toggleSection,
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
    setMobileFiltersOpen,
    applyFiltersToUrl,
  } = props;
  const { t } = useLanguage();
  const pricePresets = [
    { id: 'all', label: t.catalog.allPrices, min: '', max: '' },
    { id: 'under-1000', label: t.catalog.under1000, min: '', max: '1000' },
    { id: '1000-5000', label: t.catalog.range1000_5000, min: '1000', max: '5000' },
    { id: '5000-20000', label: t.catalog.range5000_20000, min: '5000', max: '20000' },
    { id: '20000-50000', label: t.catalog.range20000_50000, min: '20000', max: '50000' },
    { id: 'over-50000', label: t.catalog.over50000, min: '50000', max: '' },
  ];

  return (
    <>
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
    </>
  );
}
