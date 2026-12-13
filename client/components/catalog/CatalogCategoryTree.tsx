'use client';

import Link from 'next/link';
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { CategoryItem } from '@/types/marketplace';
import { useLanguage } from '@/lib/i18n';
import { trackEvent } from '@/lib/tracker';

export function CatalogCategoryTree(props: {
  open: boolean;
  onToggleOpen: () => void;
  lockedCategory?: CategoryItem;
  subcategories: CategoryItem[];
  sourceSection: string;
  category: string;
  topCategories: CategoryItem[];
  allCategories: CategoryItem[];
  expandedCatIds: Record<string, boolean>;
  showAllCategories: boolean;
  setShowAllCategories: React.Dispatch<React.SetStateAction<boolean>>;
  toggleCatExpand: (id: string) => void;
  setCategory: (v: string) => void;
  setMobileFiltersOpen: (v: boolean) => void;
  applyFiltersToUrl: (patch: Record<string, string>) => void;
}) {
  const {
    open,
    onToggleOpen,
    lockedCategory,
    subcategories,
    sourceSection,
    category,
    topCategories,
    allCategories,
    expandedCatIds,
    showAllCategories,
    setShowAllCategories,
    toggleCatExpand,
    setCategory,
    setMobileFiltersOpen,
    applyFiltersToUrl,
  } = props;
  const { lang, t } = useLanguage();
  const openSections = { categories: open };
  const toggleSection = () => onToggleOpen();
  const visibleCategories = showAllCategories ? topCategories : topCategories.slice(0, 7);

  return (
        <div className="p-4">
          <button
            type="button"
            onClick={toggleSection}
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
                        onClick={() => setShowAllCategories((v) => !v)}
                        className="px-2.5 text-xs font-semibold text-brand-primary hover:underline"
                      >
                        {showAllCategories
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
  );
}
