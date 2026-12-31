'use client';

import { FileText, Layers, Plus, Tag, Trash2 } from 'lucide-react';
import { BD_DIVISIONS, BD_DIVISION_NAMES } from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { RichTextEditor } from '@/components/RichTextEditor';
import { FlatCategory } from '@/components/sell/sellHelpers';
import { ProductCondition } from '@/types/marketplace';

export function ManageProductMainSections(props: {
  title: string;
  setTitle: (v: string) => void;
  titleBn: string;
  setTitleBn: (v: string) => void;
  shortDescription: string;
  setShortDescription: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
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
  topCats: FlatCategory[];
  subCats: FlatCategory[];
  childCats: FlatCategory[];
  brandCats: FlatCategory[];
  modelCats: FlatCategory[];
  locationDivision: string;
  setLocationDivision: (v: string) => void;
  locationDistrict: string;
  setLocationDistrict: (v: string) => void;
  streetAddress: string;
  setStreetAddress: (v: string) => void;
  condition: ProductCondition;
  setCondition: (v: ProductCondition) => void;
  listingType: 'sell' | 'donate';
  setListingType: (v: 'sell' | 'donate') => void;
  setPrice: (v: string) => void;
  setPriceOnRequest: (v: boolean) => void;
  setDiscountValue: (v: string) => void;
  specs: { key: string; value: string }[];
  setSpecs: React.Dispatch<React.SetStateAction<{ key: string; value: string }[]>>;
}) {
  const {
    title,
    setTitle,
    titleBn,
    setTitleBn,
    shortDescription,
    setShortDescription,
    description,
    setDescription,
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
    topCats,
    subCats,
    childCats,
    brandCats,
    modelCats,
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
    setPriceOnRequest,
    setDiscountValue,
    specs,
    setSpecs,
  } = props;
  const { lang } = useLanguage();

  return (
    <div className="space-y-5 lg:col-span-8">
      <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
          <FileText className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          {lang === 'bn' ? 'পণ্যের মৌলিক তথ্য' : 'Basic Product Information'}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'পণ্যের নাম *' : 'Product Title *'}
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'বাংলা নাম (ঐচ্ছিক)' : 'Bangla Title (Optional)'}
            </label>
            <input
              value={titleBn}
              onChange={(e) => setTitleBn(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-primary">
            {lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Short Summary (Optional)'}
          </label>
          <input
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
            {lang === 'bn' ? 'বিস্তারিত বিবরণ * (কমপক্ষে ১০ অক্ষর)' : 'Detailed Description * (min 10 chars)'}
          </label>
          <RichTextEditor
            value={description}
            onChange={setDescription}
            placeholder={
              lang === 'bn'
                ? 'পণ্যের বিস্তারিত তথ্য লিখুন...'
                : 'Describe your product in detail...'
            }
            minHeightClass="min-h-[180px]"
          />
        </div>
      </section>

      <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
          <Layers className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          {lang === 'bn' ? 'ক্যাটাগরি ও অবস্থান' : 'Category & Regional Placement'}
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'ক্যাটাগরি *' : 'Category *'}
            </label>
            <ScrollableSelect
              value={categoryId}
              onValueChange={(v) => {
                setCategoryId(v);
                setSubcategoryId('');
                setChildCategoryId('');
                setBrandId('');
                setModelId('');
              }}
              className="mt-1"
              buttonClassName="min-h-[40px] bg-input text-sm"
              options={topCats.map((c) => ({
                value: c._id,
                label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
              }))}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'সাব-ক্যাটাগরি' : 'Subcategory'}
            </label>
            <ScrollableSelect
              value={subcategoryId}
              onValueChange={(v) => {
                setSubcategoryId(v);
                setChildCategoryId('');
                setBrandId('');
                setModelId('');
              }}
              className="mt-1"
              buttonClassName="min-h-[40px] bg-input text-sm"
              options={[
                { value: '', label: lang === 'bn' ? 'কোনোটি নয়' : 'None' },
                ...subCats.map((c) => ({
                  value: c._id,
                  label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                })),
              ]}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'চাইল্ড ক্যাটাগরি' : 'Child Category'}
            </label>
            <ScrollableSelect
              value={childCategoryId}
              onValueChange={(v) => {
                setChildCategoryId(v);
                setBrandId('');
                setModelId('');
              }}
              className="mt-1"
              buttonClassName="min-h-[40px] bg-input text-sm"
              options={[
                { value: '', label: lang === 'bn' ? 'কোনোটি নয়' : 'None' },
                ...childCats.map((c) => ({
                  value: c._id,
                  label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                })),
              ]}
            />
          </div>
        </div>

        {(brandCats.length > 0 || modelCats.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'ব্র্যান্ড' : 'Brand'}
              </label>
              <ScrollableSelect
                value={brandId}
                onValueChange={(v) => {
                  setBrandId(v);
                  setModelId('');
                }}
                className="mt-1"
                buttonClassName="min-h-[40px] bg-input text-sm"
                options={[
                  { value: '', label: lang === 'bn' ? 'কোনোটি নয়' : 'None' },
                  ...brandCats.map((c) => ({
                    value: c._id,
                    label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                  })),
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'মডেল' : 'Model'}
              </label>
              <ScrollableSelect
                disabled={!brandId || modelCats.length === 0}
                value={modelId}
                onValueChange={setModelId}
                className="mt-1"
                buttonClassName="min-h-[40px] bg-input text-sm"
                options={[
                  { value: '', label: lang === 'bn' ? 'কোনোটি নয়' : 'None' },
                  ...modelCats.map((c) => ({
                    value: c._id,
                    label: lang === 'bn' && c.nameBn ? c.nameBn : c.name,
                  })),
                ]}
              />
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'বিভাগ *' : 'Division *'}
            </label>
            <ScrollableSelect
              value={locationDivision}
              onValueChange={(nextDiv) => {
                setLocationDivision(nextDiv);
                setLocationDistrict((BD_DIVISIONS[nextDiv] || ['Dhaka'])[0]);
              }}
              className="mt-1"
              buttonClassName="min-h-[40px] bg-input text-sm"
              options={BD_DIVISION_NAMES.map((div) => ({
                value: div,
                label: localizeDivision(div, lang),
              }))}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'জেলা *' : 'District *'}
            </label>
            <ScrollableSelect
              value={locationDistrict}
              onValueChange={setLocationDistrict}
              className="mt-1"
              buttonClassName="min-h-[40px] bg-input text-sm"
              options={(BD_DIVISIONS[locationDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                value: d,
                label: localizeDistrict(d, lang),
              }))}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'ঠিকানা' : 'Street Address'}
            </label>
            <input
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              placeholder={lang === 'bn' ? 'বাড়ি, রোড, এলাকা' : 'House, Road, Area'}
              className="mt-1 min-h-[40px] w-full rounded border border-border bg-input px-3 text-sm text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'পণ্যের অবস্থা' : 'Product Condition'}
            </label>
            <ScrollableSelect
              value={condition}
              onValueChange={(v) => setCondition(v as ProductCondition)}
              className="mt-1"
              buttonClassName="min-h-[40px] bg-input text-sm"
              options={[
                { value: 'new', label: lang === 'bn' ? 'একদম নতুন' : 'Brand New' },
                { value: 'like_new', label: lang === 'bn' ? 'নতুনের মতো' : 'Like New' },
                { value: 'good', label: lang === 'bn' ? 'ভালো' : 'Used — Good' },
                { value: 'fair', label: lang === 'bn' ? 'মোটামুটি' : 'Used — Fair' },
                { value: 'used', label: lang === 'bn' ? 'ব্যবহৃত' : 'Used' },
              ]}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-primary">
              {lang === 'bn' ? 'লিস্টিং টাইপ' : 'Listing Type'}
            </label>
            <ScrollableSelect
              value={listingType}
              onValueChange={(v) => {
                const next = v as 'sell' | 'donate';
                setListingType(next);
                if (next === 'donate') {
                  setPrice('0');
                  setPriceOnRequest(false);
                  setDiscountValue('');
                }
              }}
              className="mt-1"
              buttonClassName="min-h-[40px] bg-input text-sm"
              options={[
                { value: 'sell', label: lang === 'bn' ? 'পণ্য বিক্রি' : 'Sell Product' },
                { value: 'donate', label: lang === 'bn' ? 'বিনামূল্যে দিন' : 'Give for Free (Donate)' },
              ]}
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
            <Tag className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            {lang === 'bn' ? 'পণ্যের বৈশিষ্ট্য' : 'Specifications & Attributes'}
            <span className="rounded bg-surface-warm px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary">
              {specs.length}/10
            </span>
          </h2>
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
            className="inline-flex min-h-[32px] items-center gap-1 rounded border border-border bg-input px-3 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'bn' ? 'বৈশিষ্ট্য যোগ' : 'Add Attribute'}
          </button>
        </div>

        <div className="space-y-2.5">
          {specs.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 items-center gap-2">
              <input
                value={row.key}
                placeholder={lang === 'bn' ? 'যেমন: উপাদান' : 'e.g. Material'}
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                  )
                }
                className="col-span-5 min-h-[38px] rounded border border-border bg-input px-3 text-xs text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
              />
              <input
                value={row.value}
                placeholder={lang === 'bn' ? 'যেমন: ১০০% সুতি' : 'e.g. 100% Cotton'}
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                  )
                }
                className="col-span-6 min-h-[38px] rounded border border-border bg-input px-3 text-xs text-ink-primary focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Remove attribute"
                onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                className="col-span-1 flex min-h-[38px] items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
