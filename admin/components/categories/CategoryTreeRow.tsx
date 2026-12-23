'use client';

import {
  Award,
  Box,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { CategoryItem } from './CategoryModal';

export function CategoryTreeRow({
  cat,
  depth,
  search,
  expandedIds,
  childrenByParent,
  matchesSearch,
  onToggleExpand,
  onAddChild,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  cat: CategoryItem;
  depth: 0 | 1 | 2 | 3 | 4;
  search: string;
  expandedIds: Record<string, boolean>;
  childrenByParent: Map<string, CategoryItem[]>;
  matchesSearch: (c: CategoryItem) => boolean;
  onToggleExpand: (id: string) => void;
  onAddChild: (parentId: string) => void;
  onEdit: (c: CategoryItem) => void;
  onToggleActive: (c: CategoryItem) => void;
  onDelete: (id: string) => void;
}) {
  if (!matchesSearch(cat)) return null;
  const children = childrenByParent.get(String(cat._id)) || [];
  const hasChildren = children.length > 0;
  const isExpanded = search.trim() ? true : Boolean(expandedIds[String(cat._id)]);

  const levelBadge =
    depth === 0
      ? 'bg-emerald-50 text-brand-primary border-emerald-200'
      : depth === 1
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : depth === 2
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : depth === 3
      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
      : 'bg-violet-50 text-violet-800 border-violet-200';
  const levelText =
    depth === 0
      ? 'Category'
      : depth === 1
      ? 'Subcategory'
      : depth === 2
      ? 'Child Category'
      : depth === 3
      ? 'Brand'
      : 'Model';
  const indentClass =
    depth === 0
      ? 'border-border shadow-sm'
      : depth === 1
      ? 'ml-3 border-border/80 bg-background/70 sm:ml-6'
      : depth === 2
      ? 'ml-6 border-dashed border-border bg-surface-warm/50 sm:ml-12'
      : depth === 3
      ? 'ml-9 border-indigo-200/80 bg-indigo-50/30 sm:ml-16'
      : 'ml-12 border-violet-200/80 bg-violet-50/30 sm:ml-20';
  const addLabel =
    depth === 0
      ? 'Add Subcategory'
      : depth === 1
      ? 'Add Child'
      : depth === 2
      ? 'Add Brand'
      : 'Add Model';

  return (
    <div className="space-y-2">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-surface px-3 py-2.5 transition-colors hover:border-brand-primary/50 sm:px-4 sm:py-3 ${indentClass}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {hasChildren && (
            <button
              type="button"
              onClick={() => onToggleExpand(String(cat._id))}
              aria-label={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}
              title={isExpanded ? 'Collapse nested items' : 'Expand nested items'}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-background text-ink-secondary transition-colors hover:border-brand-primary hover:text-brand-primary"
            >
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          )}
          {cat.imageUrl ? (
            <img
              src={resolveAssetUrl(cat.imageUrl)}
              alt={cat.name}
              className="h-10 w-10 shrink-0 rounded-lg border border-border bg-background object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-brand-primary">
              {depth === 0 ? (
                <FolderOpen className="h-4 w-4" />
              ) : depth === 1 ? (
                <Folder className="h-4 w-4 text-amber-600" />
              ) : depth === 2 ? (
                <Layers className="h-4 w-4 text-sky-600" />
              ) : depth === 3 ? (
                <Award className="h-4 w-4 text-indigo-600" />
              ) : (
                <Box className="h-4 w-4 text-violet-600" />
              )}
            </span>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-bold text-ink-primary">
                {cat.name}
                {cat.nameBn ? (
                  <span className="ml-1.5 font-medium text-ink-secondary">({cat.nameBn})</span>
                ) : null}
              </p>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${levelBadge}`}>
                {levelText}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  cat.isActive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-surface-warm text-ink-secondary'
                }`}
              >
                {cat.isActive ? 'Active' : 'Archived'}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary">
              <span>/{cat.slug}</span>
              {cat.attributeSchema && cat.attributeSchema.length > 0 && (
                <span>• {cat.attributeSchema.length} spec attributes</span>
              )}
              {children.length > 0 && <span>• {children.length} nested</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {depth < 4 && (
            <button
              type="button"
              onClick={() => onAddChild(String(cat._id))}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold ${
                depth === 2
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                  : depth === 3
                  ? 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100'
                  : 'border-emerald-200 bg-emerald-50 text-brand-primary hover:bg-emerald-100'
              }`}
            >
              <Plus className="h-3 w-3" />
              {addLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(cat)}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary hover:border-brand-primary hover:text-brand-primary"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onToggleActive(cat)}
            className="rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary hover:border-brand-primary"
          >
            {cat.isActive ? 'Deactivate' : 'Activate'}
          </button>
          <button
            type="button"
            onClick={() => onDelete(cat._id)}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-danger hover:bg-rose-600 hover:text-white"
          >
            <Trash2 className="h-3 w-3" />
            Delete
          </button>
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div className="space-y-2">
          {children.map((child) => (
            <CategoryTreeRow
              key={child._id}
              cat={child}
              depth={(depth + 1) as 0 | 1 | 2 | 3 | 4}
              search={search}
              expandedIds={expandedIds}
              childrenByParent={childrenByParent}
              matchesSearch={matchesSearch}
              onToggleExpand={onToggleExpand}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onToggleActive={onToggleActive}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
