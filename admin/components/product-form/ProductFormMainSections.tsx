'use client';

import { FileText, Layers, Plus, Search, Tag, Trash2 } from 'lucide-react';
import { BD_DIVISION_NAMES, BD_DIVISIONS } from '@/lib/api';
import { ScrollableSelect } from '../ScrollableSelect';
import { CategoryOption } from './ProductFormDraftModals';

export function ProductFormMainSections(props: {
  initialProduct?: any;
  title: string;
  setTitle: (v: string) => void;
  titleBn: string;
  setTitleBn: (v: string) => void;
  shortDescription: string;
  setShortDescription: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  allCats: CategoryOption[];
  parentCats: CategoryOption[];
  subCats: CategoryOption[];
  childCats: CategoryOption[];
  brandCats: CategoryOption[];
  modelCats: CategoryOption[];
  categoryId: string;
  setCategoryId: (v: string) => void;
  subcategoryId: string;
  setSubcategoryId: (v: string) => void;
  childCategoryId: string;
  setChildCategoryId: (v: string) => void;
  brandId: string;
  setBrandId: (v: string) => void;
  modelId: string;
  setModelId: (v: string) => void;
  locationDivision: string;
  setLocationDivision: (v: string) => void;
  locationDistrict: string;
  setLocationDistrict: (v: string) => void;
  streetAddress: string;
  setStreetAddress: (v: string) => void;
  condition: 'new' | 'like_new' | 'good' | 'fair' | 'used';
  setCondition: (v: 'new' | 'like_new' | 'good' | 'fair' | 'used') => void;
  listingType: 'sell' | 'donate';
  setListingType: (v: 'sell' | 'donate') => void;
  setPrice: (v: string) => void;
  setDiscountValue: (v: string) => void;
  specs: { key: string; value: string }[];
  setSpecs: React.Dispatch<React.SetStateAction<{ key: string; value: string }[]>>;
  keywordsText: string;
  setKeywordsText: (v: string) => void;
  seoTitle: string;
  setSeoTitle: (v: string) => void;
  seoDescription: string;
  setSeoDescription: (v: string) => void;
}) {
  const {
    initialProduct,
    title,
    setTitle,
    titleBn,
    setTitleBn,
    shortDescription,
    setShortDescription,
    description,
    setDescription,
    allCats,
    parentCats,
    subCats,
    childCats,
    brandCats,
    modelCats,
    categoryId,
    setCategoryId,
    subcategoryId,
    setSubcategoryId,
    childCategoryId,
    setChildCategoryId,
    brandId,
    setBrandId,
    modelId,
    setModelId,
    locationDivision,
    setLocationDivision,
    locationDistrict,
    setLocationDistrict,
    streetAddress,
    setStreetAddress,
    condition,
    setCondition,
    listingType,
    setListingType,
    setPrice,
    setDiscountValue,
    specs,
    setSpecs,
    keywordsText,
    setKeywordsText,
    seoTitle,
    setSeoTitle,
    seoDescription,
    setSeoDescription,
  } = props;

  return (
    <div className="space-y-6 xl:col-span-8">
      <section className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center gap-2 border-b border-border pb-3">
          <FileText className="h-4 w-4 text-brand-primary" />
          <h2 className="text-sm font-bold text-ink-primary">Basic Product Information</h2>
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="prod-title" className="block text-xs font-semibold text-ink-primary">
                Product Title *
              </label>
              <input
                id="prod-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-title-bn" className="block text-xs font-semibold text-ink-primary">
                Bangla Title (Optional)
              </label>
              <input
                id="prod-title-bn"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prod-short" className="block text-xs font-semibold text-ink-primary">
              Short Summary (Optional)
            </label>
            <input
              id="prod-short"
              maxLength={400}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prod-desc" className="block text-xs font-semibold text-ink-primary">
              Detailed Description * (min 20 chars)
            </label>
            <textarea
              id="prod-desc"
              required
              minLength={20}
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-border bg-background p-3.5 text-sm leading-relaxed focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2 border-b border-border pb-3">
          <Layers className="h-4 w-4 text-brand-primary" />
          <h2 className="text-sm font-bold text-ink-primary">Category &amp; Regional Placement</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="prod-cat" className="block text-xs font-semibold text-ink-primary">
              Category *
            </label>
            <ScrollableSelect
              id="prod-cat"
              required
              value={categoryId}
              onValueChange={(val) => {
                setCategoryId(val);
                setSubcategoryId('');
                setChildCategoryId('');
                setBrandId('');
                setModelId('');
                if (!initialProduct && val) {
                  const cat = allCats.find((c) => c._id === val);
                  if (cat?.attributeSchema?.length && specs.every((s) => !s.key.trim() && !s.value.trim())) {
                    setSpecs(cat.attributeSchema.slice(0, 10).map((k) => ({ key: k, value: '' })));
                  }
                }
              }}
              placeholder="Select category"
              options={[
                { value: '', label: 'Select category' },
                ...parentCats.map((c) => ({ value: c._id, label: c.name })),
              ]}
              className="mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="prod-subcat" className="block text-xs font-semibold text-ink-primary">
              Subcategory
            </label>
            <ScrollableSelect
              id="prod-subcat"
              value={subcategoryId}
              onValueChange={(val) => {
                setSubcategoryId(val);
                setChildCategoryId('');
                setBrandId('');
                setModelId('');
              }}
              options={[
                { value: '', label: 'None' },
                ...subCats.map((c) => ({ value: c._id, label: c.name })),
                { value: '__others__', label: 'Others' },
              ]}
              className="mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="prod-childcat" className="block text-xs font-semibold text-ink-primary">
              Child Category
            </label>
            <ScrollableSelect
              id="prod-childcat"
              disabled={!subcategoryId || subcategoryId === '__others__'}
              value={childCategoryId}
              onValueChange={(val) => {
                setChildCategoryId(val);
                setBrandId('');
                setModelId('');
              }}
              options={[
                { value: '', label: 'None' },
                ...childCats.map((c) => ({ value: c._id, label: c.name })),
                { value: '__others__', label: 'Others' },
              ]}
              className="mt-1.5"
            />
          </div>
        </div>

        {(brandCats.length > 0 || modelCats.length > 0) && (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="prod-brand" className="block text-xs font-semibold text-ink-primary">
                Brand
              </label>
              <ScrollableSelect
                id="prod-brand"
                disabled={!childCategoryId || childCategoryId === '__others__' || brandCats.length === 0}
                value={brandId}
                onValueChange={(val) => {
                  setBrandId(val);
                  setModelId('');
                }}
                options={[
                  { value: '', label: 'None' },
                  ...brandCats.map((c) => ({ value: c._id, label: c.name })),
                  { value: '__others__', label: 'Others' },
                ]}
                className="mt-1.5"
              />
            </div>

            <div>
              <label htmlFor="prod-model" className="block text-xs font-semibold text-ink-primary">
                Model
              </label>
              <ScrollableSelect
                id="prod-model"
                disabled={!brandId || brandId === '__others__' || modelCats.length === 0}
                value={modelId}
                onValueChange={(val) => setModelId(val)}
                options={[
                  { value: '', label: 'None' },
                  ...modelCats.map((c) => ({ value: c._id, label: c.name })),
                  { value: '__others__', label: 'Others' },
                ]}
                className="mt-1.5"
              />
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="prod-division" className="block text-xs font-semibold text-ink-primary">
              Division *
            </label>
            <ScrollableSelect
              id="prod-division"
              value={locationDivision}
              onValueChange={(nextDiv) => {
                setLocationDivision(nextDiv);
                const firstDist = (BD_DIVISIONS[nextDiv] || ['Dhaka'])[0];
                setLocationDistrict(firstDist);
              }}
              options={BD_DIVISION_NAMES.map((div) => ({ value: div, label: div }))}
              className="mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="prod-district" className="block text-xs font-semibold text-ink-primary">
              District *
            </label>
            <ScrollableSelect
              id="prod-district"
              value={locationDistrict}
              onValueChange={(val) => setLocationDistrict(val)}
              options={(BD_DIVISIONS[locationDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                value: d,
                label: d,
              }))}
              className="mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="prod-street" className="block text-xs font-semibold text-ink-primary">
              Street Address
            </label>
            <input
              id="prod-street"
              placeholder="House, Road, Area"
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="prod-condition" className="block text-xs font-semibold text-ink-primary">
              Product Condition
            </label>
            <ScrollableSelect
              id="prod-condition"
              value={condition}
              onValueChange={(val) => setCondition(val as any)}
              className="mt-1.5"
              buttonClassName="min-h-[42px] bg-background"
              options={[
                { value: 'new', label: 'Brand New' },
                { value: 'like_new', label: 'Used – Like New' },
                { value: 'good', label: 'Used – Good' },
                { value: 'fair', label: 'Used – Fair' },
                { value: 'used', label: 'Used' },
              ]}
            />
          </div>

          <div>
            <label htmlFor="prod-listingtype" className="block text-xs font-semibold text-ink-primary">
              Listing Type
            </label>
            <ScrollableSelect
              id="prod-listingtype"
              value={listingType}
              onValueChange={(val) => {
                const nextVal = val as 'sell' | 'donate';
                setListingType(nextVal);
                if (nextVal === 'donate') {
                  setPrice('0');
                  setDiscountValue('');
                }
              }}
              className="mt-1.5"
              buttonClassName="min-h-[42px] bg-background"
              options={[
                { value: 'sell', label: 'Sell Product' },
                { value: 'donate', label: 'Give for Free (Donate)' },
              ]}
            />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-brand-primary" />
            <h2 className="text-sm font-bold text-ink-primary">Specifications &amp; Attributes</h2>
            <span className="rounded bg-surface-warm px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary">
              {specs.length}/10
            </span>
          </div>
          <button
            type="button"
            disabled={specs.length >= 10}
            onClick={() => setSpecs((prev) => (prev.length >= 10 ? prev : [...prev, { key: '', value: '' }]))}
            className="inline-flex items-center gap-1 rounded-lg border border-brand-primary/30 bg-brand-primary/5 px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Attribute
          </button>
        </div>

        <div className="space-y-2.5">
          {specs.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:gap-2.5">
              <input
                type="text"
                placeholder="Attribute (e.g. Material)"
                value={row.key}
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                  )
                }
                className="min-h-[40px] rounded-lg border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none sm:col-span-5"
              />
              <input
                type="text"
                placeholder="Value (e.g. Half-Silk Cotton)"
                value={row.value}
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                  )
                }
                className="min-h-[40px] rounded-lg border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none sm:col-span-6"
              />
              <button
                type="button"
                aria-label="Remove specification"
                onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                className="flex min-h-[38px] items-center justify-center rounded-lg border border-border text-danger hover:bg-rose-50 sm:col-span-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
          <Search className="h-4 w-4 text-brand-primary" />
          <h2 className="text-sm font-bold text-ink-primary">Search &amp; SEO Metadata</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="prod-kw" className="block text-xs font-semibold text-ink-primary">
              Search Keywords (comma separated)
            </label>
            <input
              id="prod-kw"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="jamdani, saree, handloom"
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prod-seotitle" className="block text-xs font-semibold text-ink-primary">
              SEO Title (Optional)
            </label>
            <input
              id="prod-seotitle"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prod-seodesc" className="block text-xs font-semibold text-ink-primary">
              SEO Description (Optional)
            </label>
            <input
              id="prod-seodesc"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
