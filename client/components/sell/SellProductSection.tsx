'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { ProductCondition } from '@/types/marketplace';
import { FlatCategory } from './sellHelpers';

export function SellProductSection(props: {
  title: string;
  setTitle: (v: string) => void;
  titleBn: string;
  setTitleBn: (v: string) => void;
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
  allCats: FlatCategory[];
  topCats: FlatCategory[];
  subcategories: FlatCategory[];
  childCategories: FlatCategory[];
  brandOptions: FlatCategory[];
  modelOptions: FlatCategory[];
  selectedCat?: FlatCategory;
  condition: ProductCondition;
  setCondition: (v: ProductCondition) => void;
  shortDescription: string;
  setShortDescription: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  specs: { key: string; value: string }[];
  setSpecs: React.Dispatch<React.SetStateAction<{ key: string; value: string }[]>>;
}) {
  const {
    title,
    setTitle,
    titleBn,
    setTitleBn,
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
    allCats,
    topCats,
    subcategories,
    childCategories,
    brandOptions,
    modelOptions,
    selectedCat,
    condition,
    setCondition,
    shortDescription,
    setShortDescription,
    description,
    setDescription,
    specs,
    setSpecs,
  } = props;
  const { lang, t } = useLanguage();

  return (
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
            <h2 className="border-b border-border pb-2.5 text-base font-bold text-ink-primary">
              {t.sell.step2}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sell-title" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.productName}
                </label>
                <input
                  id="sell-title"
                  type="text"
                  required
                  minLength={3}
                  placeholder={t.sell.productNamePlaceholder}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-title-bn" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.productNameBn}
                </label>
                <input
                  id="sell-title-bn"
                  type="text"
                  placeholder={t.sell.productNameBnPlaceholder}
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-cat" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.category}
                </label>
                <ScrollableSelect
                  id="sell-cat"
                  required
                  value={categoryId}
                  onValueChange={(val) => {
                    setCategoryId(val);
                    setSubcategoryId('');
                    setChildCategoryId('');
                    setBrandId('');
                    setModelId('');
                    if (val) {
                      const cat = allCats.find((c) => c._id === val);
                      if (cat?.attributeSchema?.length && specs.every((s) => !s.key.trim() && !s.value.trim())) {
                        setSpecs(cat.attributeSchema.map((k) => ({ key: k, value: '' })));
                      }
                    }
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  placeholder={t.sell.selectCategory}
                  options={[
                    { value: '', label: t.sell.selectCategory },
                    ...topCats.map((c) => ({
                      value: c._id,
                      label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                    })),
                  ]}
                />
              </div>

              {categoryId && (
                <div>
                  <label htmlFor="sell-subcat" className="block text-xs font-semibold text-ink-primary">
                    {t.sell.subcategory}
                  </label>
                  <ScrollableSelect
                    id="sell-subcat"
                    value={subcategoryId}
                    onValueChange={(val) => {
                      setSubcategoryId(val);
                      setChildCategoryId('');
                      setBrandId('');
                      setModelId('');
                    }}
                    className="mt-1"
                    buttonClassName="min-h-[40px] bg-input text-sm"
                    options={[
                      {
                        value: '',
                        label:
                          lang === 'bn'
                            ? `${selectedCat?.nameBn || selectedCat?.name || ''}-এর সব`
                            : `All in ${selectedCat?.name}`,
                      },
                      ...subcategories.map((sub) => ({
                        value: sub._id,
                        label: lang === 'bn' && sub.nameBn ? sub.nameBn : sub.name,
                      })),
                      {
                        value: '__others__',
                        label: lang === 'bn' ? 'অন্যান্য' : 'Others',
                      },
                    ]}
                  />
                </div>
              )}

              {subcategoryId && subcategoryId !== '__others__' && (
                <div>
                  <label htmlFor="sell-childcat" className="block text-xs font-semibold text-ink-primary">
                    {t.sell.childCategory}
                  </label>
                  <ScrollableSelect
                    id="sell-childcat"
                    value={childCategoryId}
                    onValueChange={(val) => {
                      setChildCategoryId(val);
                      setBrandId('');
                      setModelId('');
                    }}
                    className="mt-1"
                    buttonClassName="min-h-[40px] bg-input text-sm"
                    options={[
                      { value: '', label: t.sell.allOption },
                      ...childCategories.map((child) => ({
                        value: child._id,
                        label: lang === 'bn' && child.nameBn ? child.nameBn : child.name,
                      })),
                      {
                        value: '__others__',
                        label: lang === 'bn' ? 'অন্যান্য' : 'Others',
                      },
                    ]}
                  />
                </div>
              )}

              {childCategoryId && childCategoryId !== '__others__' && brandOptions.length > 0 && (
                <div>
                  <label htmlFor="sell-brand" className="block text-xs font-semibold text-ink-primary">
                    {lang === 'bn' ? 'ব্র্যান্ড' : 'Brand'}
                  </label>
                  <ScrollableSelect
                    id="sell-brand"
                    value={brandId}
                    onValueChange={(val) => {
                      setBrandId(val);
                      setModelId('');
                    }}
                    className="mt-1"
                    buttonClassName="min-h-[40px] bg-input text-sm"
                    options={[
                      { value: '', label: t.sell.allOption },
                      ...brandOptions.map((b) => ({
                        value: b._id,
                        label: lang === 'bn' && b.nameBn ? b.nameBn : b.name,
                      })),
                      {
                        value: '__others__',
                        label: lang === 'bn' ? 'অন্যান্য' : 'Others',
                      },
                    ]}
                  />
                </div>
              )}

              {brandId && brandId !== '__others__' && modelOptions.length > 0 && (
                <div>
                  <label htmlFor="sell-model" className="block text-xs font-semibold text-ink-primary">
                    {lang === 'bn' ? 'মডেল' : 'Model'}
                  </label>
                  <ScrollableSelect
                    id="sell-model"
                    value={modelId}
                    onValueChange={setModelId}
                    className="mt-1"
                    buttonClassName="min-h-[40px] bg-input text-sm"
                    options={[
                      { value: '', label: t.sell.allOption },
                      ...modelOptions.map((m) => ({
                        value: m._id,
                        label: lang === 'bn' && m.nameBn ? m.nameBn : m.name,
                      })),
                      {
                        value: '__others__',
                        label: lang === 'bn' ? 'অন্যান্য' : 'Others',
                      },
                    ]}
                  />
                </div>
              )}

              <div>
                <label htmlFor="sell-condition" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.condition}
                </label>
                <ScrollableSelect
                  id="sell-condition"
                  value={condition}
                  onValueChange={(val) => setCondition(val as ProductCondition)}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-input text-sm"
                  options={[
                    { value: 'new', label: t.sell.condNewOpt },
                    { value: 'like_new', label: t.sell.condLikeNewOpt },
                    { value: 'good', label: t.sell.condGoodOpt },
                    { value: 'fair', label: t.sell.condFairOpt },
                    { value: 'used', label: t.sell.condUsedOpt },
                  ]}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sell-short" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.shortSummary}
                </label>
                <input
                  id="sell-short"
                  type="text"
                  maxLength={400}
                  placeholder={t.sell.shortSummaryPlaceholder}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sell-desc" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.description}
                </label>
                <textarea
                  id="sell-desc"
                  rows={5}
                  required
                  minLength={10}
                  placeholder={t.sell.descPlaceholder}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-input p-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              {/* Specifications */}
              <div className="space-y-2.5 sm:col-span-2 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-bold text-ink-primary">
                    <span>{t.sell.specsOptional}</span>
                    <span className="rounded bg-surface-warm px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary">
                      {specs.length}/10
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={
                      specs.length >= 10 ||
                      specs.some((r) => !r.key.trim() || !r.value.trim())
                    }
                    onClick={() =>
                      setSpecs((prev) =>
                        prev.length >= 10 || prev.some((r) => !r.key.trim() || !r.value.trim())
                          ? prev
                          : [...prev, { key: '', value: '' }]
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> {t.sell.addAttribute}
                  </button>
                </div>
                {specs.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      placeholder={t.sell.attrKeyPlaceholder}
                      value={row.key}
                      onChange={(e) =>
                        setSpecs((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      className="min-h-[38px] rounded border border-border bg-input px-2.5 text-xs sm:col-span-5"
                    />
                    <input
                      type="text"
                      placeholder={t.sell.attrValPlaceholder}
                      value={row.value}
                      onChange={(e) =>
                        setSpecs((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                        )
                      }
                      className="min-h-[38px] rounded border border-border bg-input px-2.5 text-xs sm:col-span-6"
                    />
                    <button
                      type="button"
                      aria-label="Remove specification"
                      onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                      className="flex min-h-[38px] items-center justify-center rounded border border-border text-danger hover:bg-rose-50 sm:col-span-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
  );
}
