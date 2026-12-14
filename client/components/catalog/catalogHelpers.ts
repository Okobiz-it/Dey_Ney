import { CategoryItem } from '@/types/marketplace';
import { AppLang, localizeDistrict, localizeDivision } from '@/lib/i18n';

export interface ActiveFilterChip {
  label: string;
  clear: () => void;
}

export function buildActiveFilterChips(params: {
  q: string;
  lockedCategory?: CategoryItem;
  category: string;
  selectedCategoryObj?: CategoryItem;
  division: string;
  district: string;
  appliedMinPrice: string;
  appliedMaxPrice: string;
  ownershipType: string;
  listingType: string;
  condition: string;
  availability: string;
  priceType: string;
  deliveryAvailable: boolean;
  lang: AppLang;
  t: any;
  setSearchInput: (v: string) => void;
  setQ: (v: string) => void;
  setMinPrice: (v: string) => void;
  setMaxPrice: (v: string) => void;
  applyFiltersToUrl: (patch: Record<string, string>) => void;
}): ActiveFilterChip[] {
  const {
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
  } = params;

  const activeChips: ActiveFilterChip[] = [];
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
    const fmt = (v: string) => {
      const n = Number(v);
      return Number.isFinite(n)
        ? `৳${new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-BD', { maximumFractionDigits: 0 }).format(n)}`
        : `৳${v}`;
    };
    const label =
      appliedMinPrice && appliedMaxPrice
        ? `${t.catalog.priceBdt}: ${fmt(appliedMinPrice)} - ${fmt(appliedMaxPrice)}`
        : appliedMinPrice
        ? `${t.catalog.priceBdt}: ${fmt(appliedMinPrice)}+`
        : `${t.catalog.priceBdt}: ≤ ${fmt(appliedMaxPrice)}`;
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
  return activeChips;
}
