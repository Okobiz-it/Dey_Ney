'use client';

import Link from 'next/link';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CategoryItem } from '@/types/marketplace';
import { useLanguage } from '@/lib/i18n';
import { trackEvent } from '@/lib/tracker';

function hasActiveDescendant(
  nodeId: string,
  activeSlug: string,
  allCategories: CategoryItem[],
  depth = 0
): boolean {
  if (!activeSlug || depth > 5) return false;
  const kids = allCategories.filter((c) => String(c.parentId) === String(nodeId));
  return kids.some(
    (k) => k.slug === activeSlug || hasActiveDescendant(k._id, activeSlug, allCategories, depth + 1)
  );
}

function RecursiveCategoryNode({
  node,
  depth,
  allCategories,
  category,
  expandedCatIds,
  sourceSection,
  lang,
  toggleCatExpand,
  setCategory,
  setMobileFiltersOpen,
  applyFiltersToUrl,
}: {
  node: CategoryItem;
  depth: number;
  allCategories: CategoryItem[];
  category: string;
  expandedCatIds: Record<string, boolean>;
  sourceSection: string;
  lang: 'bn' | 'en';
  toggleCatExpand: (id: string) => void;
  setCategory: (v: string) => void;
  setMobileFiltersOpen: (v: boolean) => void;
  applyFiltersToUrl: (patch: Record<string, string>) => void;
}) {
  const kids = depth < 5 ? allCategories.filter((c) => String(c.parentId) === String(node._id)) : [];
  const isNodeActive =
    category === node.slug || hasActiveDescendant(node._id, category, allCategories);
  const isExpanded = expandedCatIds[node._id] ?? isNodeActive;
  const label = lang === 'bn' && node.nameBn ? node.nameBn : node.name;
  const textSize =
    depth === 0 ? 'text-[13.5px] py-1.5 px-2.5' : depth === 1 ? 'text-[13px] py-1 px-2' : 'text-xs py-1 px-2';

  return (
    <li className="space-y-1">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            setCategory(node.slug);
            setMobileFiltersOpen(false);
            trackEvent({
              eventType: 'filter_applied',
              categoryId: node._id,
              sourceSection,
            });
            applyFiltersToUrl({ category: node.slug });
          }}
          className={`flex-1 rounded text-left transition-colors ${textSize} ${
            category === node.slug
              ? 'bg-surface-warm font-bold text-ink-primary'
              : 'text-ink-secondary hover:bg-surface-warm hover:text-ink-primary'
          }`}
        >
          {label}
        </button>
        {kids.length > 0 && (
          <button
            type="button"
            onClick={() => toggleCatExpand(node._id)}
            aria-label={isExpanded ? `Collapse ${label}` : `Expand ${label}`}
            className="shrink-0 rounded p-1 text-ink-secondary hover:bg-surface-warm hover:text-brand-primary"
          >
            {isExpanded ? (
              <ChevronUp className={depth === 0 ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
            ) : (
              <ChevronDown className={depth === 0 ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
            )}
          </button>
        )}
      </div>

      {kids.length > 0 && isExpanded && (
        <ul className={`${depth === 0 ? 'ml-2.5' : 'ml-2'} space-y-0.5 border-l border-border pl-2`}>
          {kids.map((child) => (
            <RecursiveCategoryNode
              key={child._id}
              node={child}
              depth={depth + 1}
              allCategories={allCategories}
              category={category}
              expandedCatIds={expandedCatIds}
              sourceSection={sourceSection}
              lang={lang}
              toggleCatExpand={toggleCatExpand}
              setCategory={setCategory}
              setMobileFiltersOpen={setMobileFiltersOpen}
              applyFiltersToUrl={applyFiltersToUrl}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function LockedSubList({ nodes, lang, depth = 0 }: { nodes: CategoryItem[]; lang: 'bn' | 'en'; depth?: number }) {
  if (!nodes || nodes.length === 0 || depth > 4) return null;
  return (
    <ul className={`${depth === 0 ? 'mt-2 border-l-2 pl-3' : 'border-l pl-2.5'} space-y-1 border-border`}>
      {nodes.map((node) => (
        <li key={node._id} className="space-y-1">
          <Link
            href={`/products?category=${encodeURIComponent(node.slug)}`}
            className={`block transition-colors hover:text-brand-primary ${
              depth === 0 ? 'text-xs font-medium text-ink-secondary' : 'text-[11px] text-ink-secondary/90'
            }`}
          >
            {lang === 'bn' && node.nameBn ? node.nameBn : node.name}
          </Link>
          {node.children && node.children.length > 0 && (
            <LockedSubList nodes={node.children} lang={lang} depth={depth + 1} />
          )}
        </li>
      ))}
    </ul>
  );
}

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
  const visibleCategories = showAllCategories ? topCategories : topCategories.slice(0, 7);

  return (
    <div className="p-4">
      <button
        type="button"
        onClick={onToggleOpen}
        className="flex w-full items-center justify-between text-[13px] font-bold uppercase tracking-wider text-ink-primary"
      >
        <span>{t.catalog.categories}</span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-ink-secondary" />
        ) : (
          <ChevronDown className="h-4 w-4 text-ink-secondary" />
        )}
      </button>

      {open && (
        <div className="thin-scrollbar mt-3 max-h-[280px] overflow-y-auto pr-1.5">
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
                <LockedSubList nodes={subcategories} lang={lang} />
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
              {visibleCategories.map((c) => (
                <RecursiveCategoryNode
                  key={c._id}
                  node={c}
                  depth={0}
                  allCategories={allCategories}
                  category={category}
                  expandedCatIds={expandedCatIds}
                  sourceSection={sourceSection}
                  lang={lang}
                  toggleCatExpand={toggleCatExpand}
                  setCategory={setCategory}
                  setMobileFiltersOpen={setMobileFiltersOpen}
                  applyFiltersToUrl={applyFiltersToUrl}
                />
              ))}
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
