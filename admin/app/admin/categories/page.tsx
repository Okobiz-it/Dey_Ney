'use client';

import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderTree,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { portalFetch, resolveAssetUrl } from '@/lib/api';

interface CategoryItem {
  _id: string;
  name: string;
  nameBn?: string;
  slug: string;
  parentId?: string | null;
  description?: string;
  imageUrl?: string;
  displayOrder?: number;
  isActive: boolean;
  attributeSchema?: string[];
}

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [parentId, setParentId] = useState('');
  const [description, setDescription] = useState('');
  const [attrs, setAttrs] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const unsavedCatImagesRef = useRef<Set<string>>(new Set());
  const [submittingCat, setSubmittingCat] = useState(false);
  const [initialCatSnapshot, setInitialCatSnapshot] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    categories.forEach((c) => {
      if ((childrenByParent.get(String(c._id)) || []).length > 0) {
        next[String(c._id)] = true;
      }
    });
    setExpandedIds(next);
  };
  const collapseAll = () => setExpandedIds({});

  const { data } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () =>
      portalFetch<{ categories: CategoryItem[] }>('/categories?includeInactive=true').then(
        (r) => r.data.categories
      ),
  });

  const categories = useMemo(() => data || [], [data]);

  const { topLevel, subcategories, childCategories, byId, childrenByParent } = useMemo(() => {
    const map = new Map<string, CategoryItem>();
    categories.forEach((c) => map.set(String(c._id), c));

    const grouped = new Map<string, CategoryItem[]>();
    categories.forEach((c) => {
      const key = c.parentId ? String(c.parentId) : 'root';
      const list = grouped.get(key) || [];
      list.push(c);
      grouped.set(key, list);
    });

    const roots = grouped.get('root') || [];
    const subs: CategoryItem[] = [];
    const children: CategoryItem[] = [];

    roots.forEach((r) => {
      const subList = grouped.get(String(r._id)) || [];
      subList.forEach((s) => {
        subs.push(s);
        const childList = grouped.get(String(s._id)) || [];
        childList.forEach((ch) => children.push(ch));
      });
    });

    return {
      topLevel: roots,
      subcategories: subs,
      childCategories: children,
      byId: map,
      childrenByParent: grouped,
    };
  }, [categories]);

  const selectedParent = parentId ? byId.get(parentId) : null;
  const selectedLevelLabel = !selectedParent
    ? 'Level 1 · Main Category'
    : !selectedParent.parentId
    ? 'Level 2 · Subcategory'
    : 'Level 3 · Child Category';

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setNameBn('');
    setParentId('');
    setDisplayOrder('0');
    setDescription('');
    setAttrs('');
    setImageUrl('');
  };

  const openCreateModal = (initialParentId = '') => {
    resetForm();
    setParentId(initialParentId);
    setInitialCatSnapshot('');
    setMsg(null);
    setErr(null);
    setModalOpen(true);
  };

  const startEdit = (cat: CategoryItem) => {
    const nextName = cat.name || '';
    const nextNameBn = cat.nameBn || '';
    const nextParentId = cat.parentId ? String(cat.parentId) : '';
    const nextOrder = String(cat.displayOrder ?? 0);
    const nextDesc = cat.description || '';
    const nextAttrs = Array.isArray(cat.attributeSchema) ? cat.attributeSchema.join(', ') : '';
    const nextImg = cat.imageUrl || '';
    setEditingId(String(cat._id));
    setName(nextName);
    setNameBn(nextNameBn);
    setParentId(nextParentId);
    setDisplayOrder(nextOrder);
    setDescription(nextDesc);
    setAttrs(nextAttrs);
    setImageUrl(nextImg);
    setInitialCatSnapshot(
      JSON.stringify({
        name: nextName,
        nameBn: nextNameBn,
        parentId: nextParentId,
        displayOrder: nextOrder,
        description: nextDesc,
        attrs: nextAttrs,
        imageUrl: nextImg,
      })
    );
    setMsg(null);
    setErr(null);
    setModalOpen(true);
  };

  const currentCatSnapshot = JSON.stringify({
    name,
    nameBn,
    parentId,
    displayOrder,
    description,
    attrs,
    imageUrl,
  });
  const isCatDirty = Boolean(editingId) ? currentCatSnapshot !== initialCatSnapshot : true;
  const isCatReady =
    !submittingCat &&
    !uploadingImg &&
    name.trim().length >= 2 &&
    (Boolean(editingId) ? isCatDirty : true);

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCatReady) return;
    setMsg(null);
    setErr(null);
    setSubmittingCat(true);
    const payload = {
      name,
      nameBn: nameBn || undefined,
      parentId: parentId || null,
      description: description || undefined,
      imageUrl: parentId ? '' : imageUrl || (editingId ? '' : undefined),
      displayOrder: Number(displayOrder) || 0,
      attributeSchema: attrs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editingId) {
        await portalFetch(`/categories/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMsg(`${selectedLevelLabel.split('·')[1]?.trim() || 'Category'} updated successfully.`);
      } else {
        await portalFetch('/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg(`${selectedLevelLabel.split('·')[1]?.trim() || 'Category'} created successfully.`);
      }
      unsavedCatImagesRef.current.clear();
      resetForm();
      setModalOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin-categories'] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setSubmittingCat(false);
    }
  };

  const toggleActive = async (cat: CategoryItem) => {
    await portalFetch(`/categories/${cat._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    void qc.invalidateQueries({ queryKey: ['admin-categories'] });
  };

  const deleteCat = async () => {
    if (!deleteId) return;
    setErr(null);
    try {
      await portalFetch(`/categories/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      setMsg('Category deleted successfully.');
      void qc.invalidateQueries({ queryKey: ['admin-categories'] });
    } catch (error) {
      setDeleteId(null);
      setErr((error as Error).message);
    }
  };

  const matchesSearch = (cat: CategoryItem): boolean => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    if (
      cat.name.toLowerCase().includes(q) ||
      (cat.nameBn || '').toLowerCase().includes(q) ||
      cat.slug.toLowerCase().includes(q)
    ) {
      return true;
    }
    const kids = childrenByParent.get(String(cat._id)) || [];
    return kids.some(matchesSearch);
  };

  const renderCategoryRow = (cat: CategoryItem, depth: 0 | 1 | 2) => {
    if (!matchesSearch(cat)) return null;
    const children = childrenByParent.get(String(cat._id)) || [];
    const hasChildren = children.length > 0;
    const isExpanded = search.trim() ? true : Boolean(expandedIds[String(cat._id)]);

    const levelBadge =
      depth === 0
        ? 'bg-emerald-50 text-brand-primary border-emerald-200'
        : depth === 1
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-sky-50 text-sky-800 border-sky-200';
    const levelText = depth === 0 ? 'Category' : depth === 1 ? 'Subcategory' : 'Child Category';

    return (
      <div key={cat._id} className="space-y-2">
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-surface px-4 py-3 transition-colors hover:border-brand-primary/50 ${
            depth === 0
              ? 'border-border shadow-sm'
              : depth === 1
              ? 'ml-6 border-border/80 bg-background/70'
              : 'ml-12 border-dashed border-border bg-surface-warm/50'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {hasChildren && (
              <button
                type="button"
                onClick={() => toggleExpand(String(cat._id))}
                aria-label={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}
                title={isExpanded ? 'Collapse nested items' : 'Expand nested items'}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-background text-ink-secondary transition-colors hover:border-brand-primary hover:text-brand-primary"
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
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
                ) : (
                  <Layers className="h-4 w-4 text-sky-600" />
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
            {depth < 2 && (
              <button
                type="button"
                onClick={() => openCreateModal(String(cat._id))}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-brand-primary hover:bg-emerald-100"
              >
                <Plus className="h-3 w-3" />
                {depth === 0 ? 'Add Subcategory' : 'Add Child'}
              </button>
            )}
            <button
              type="button"
              onClick={() => startEdit(cat)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary hover:border-brand-primary hover:text-brand-primary"
            >
              <Pencil className="h-3 w-3" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => void toggleActive(cat)}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary hover:border-brand-primary"
            >
              {cat.isActive ? 'Deactivate' : 'Activate'}
            </button>
            <button
              type="button"
              onClick={() => setDeleteId(cat._id)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-danger hover:bg-rose-600 hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </button>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="space-y-2">
            {children.map((child) => renderCategoryRow(child, (depth + 1) as 0 | 1 | 2))}
          </div>
        )}
      </div>
    );
  };

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-6">
        {/* Header & Create Button */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-6 py-4 shadow-sm">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-primary">
              <FolderTree className="h-5 w-5 text-brand-primary" />
              Category Hierarchy Manager
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Organize marketplace taxonomy across 3 levels: Main Categories, Subcategories, and Child Categories.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-brand-primary">
              {topLevel.length} Categories
            </span>
            <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800">
              {subcategories.length} Subcategories
            </span>
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 font-semibold text-sky-800">
              {childCategories.length} Child Categories
            </span>
            <button
              type="button"
              onClick={() => openCreateModal('')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Category
            </button>
          </div>
        </div>

        {msg && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900 shadow-sm">
            {msg}
          </p>
        )}
        {err && !modalOpen && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800 shadow-sm">
            {err}
          </p>
        )}

        {/* Full-Width Category Tree */}
        <div className="w-full space-y-4 rounded-xl border border-border bg-surface p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="text-sm font-bold text-ink-primary">Category &amp; Subcategory Tree</h2>
              <p className="text-[11px] text-ink-secondary">
                Click the arrow on any category or subcategory to expand/collapse nested items.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={expandAll}
                className="rounded border border-border bg-background px-2.5 py-1.5 text-[11px] font-semibold text-ink-primary hover:border-brand-primary"
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="rounded border border-border bg-background px-2.5 py-1.5 text-[11px] font-semibold text-ink-primary hover:border-brand-primary"
              >
                Collapse All
              </button>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter categories..."
                  className="min-h-[38px] w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </div>

          {topLevel.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background p-10 text-center text-xs text-ink-secondary">
              No categories found. Click &ldquo;Create Category&rdquo; in the top right to add your first category.
            </div>
          ) : (
            <div className="space-y-3">{topLevel.map((root) => renderCategoryRow(root, 0))}</div>
          )}
        </div>
      </div>

      {/* Create / Edit Category Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Category' : 'Create Category'}
        >
          <form
            onSubmit={submitCategory}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                {editingId ? (
                  <Pencil className="h-4 w-4 text-brand-primary" />
                ) : (
                  <FolderPlus className="h-4 w-4 text-brand-primary" />
                )}
                <h2 className="text-sm font-bold text-ink-primary">
                  {editingId ? 'Edit Category' : 'Create Category'}
                </h2>
                <span className="rounded-full bg-surface-warm px-2.5 py-0.5 text-[10px] font-bold text-brand-primary">
                  {selectedLevelLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
                aria-label="Close modal"
                className="rounded-lg p-1 text-ink-secondary hover:bg-surface-warm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {err && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                {err}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-ink-primary">Parent Placement</label>
              <ScrollableSelect
                value={parentId}
                onValueChange={(val) => setParentId(val)}
                options={[
                  { value: '', label: 'None — Top-Level Category' },
                  ...topLevel
                    .filter((p) => String(p._id) !== editingId)
                    .map((p) => ({
                      value: p._id,
                      label: `↳ ${p.name}`,
                      group: 'Under Main Category (Creates Subcategory)',
                    })),
                  ...subcategories
                    .filter(
                      (sub) => String(sub._id) !== editingId && String(sub.parentId) !== editingId
                    )
                    .map((sub) => {
                      const parentName = sub.parentId ? byId.get(String(sub.parentId))?.name : '';
                      return {
                        value: sub._id,
                        label: `${parentName ? `${parentName} → ` : ''}${sub.name}`,
                        group: 'Under Subcategory (Creates Child Category)',
                      };
                    }),
                ]}
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-ink-primary">Name (English) *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jamdani Sarees"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">Bangla Name</label>
                <input
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  placeholder="যেমন: জামদানি শাড়ি"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>

            <div className={parentId ? '' : 'grid gap-3 sm:grid-cols-2'}>
              <div>
                <label className="block text-xs font-semibold text-ink-primary">Display Order</label>
                <input
                  type="number"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
              {!parentId && (
                <div>
                  <label className="block text-xs font-semibold text-ink-primary">
                    Category Image (1:1 Square)
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    {imageUrl && (
                      <div className="relative shrink-0">
                        <img
                          src={resolveAssetUrl(imageUrl)}
                          alt="Category preview"
                          className="h-10 w-10 rounded-lg border border-border object-cover"
                        />
                        <button
                          type="button"
                          title="Remove image"
                          onClick={() => {
                            const removed = imageUrl;
                            setImageUrl('');
                            // Only delete freshly uploaded unsaved images immediately; persisted images
                            // are deleted by the server PATCH handler after save succeeds.
                            if (removed && unsavedCatImagesRef.current.has(removed)) {
                              unsavedCatImagesRef.current.delete(removed);
                              void portalFetch('/uploads/images', {
                                method: 'DELETE',
                                body: JSON.stringify({ key: removed }),
                              }).catch(() => undefined);
                            }
                          }}
                          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-white shadow"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    )}
                    <label className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-brand-primary/50 bg-background px-3 text-xs font-semibold text-brand-primary hover:bg-emerald-50">
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      {uploadingImg ? 'Compressing...' : imageUrl ? 'Replace' : 'Upload Image'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingImg}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingImg(true);
                          setErr(null);
                          const prevUrl = imageUrl;
                          try {
                            const fd = new FormData();
                            fd.append('images', file);
                            const res = await portalFetch<{ url: string }[]>('/uploads/images', {
                              method: 'POST',
                              body: fd,
                            });
                            if (res.data?.[0]?.url) {
                              const nextUrl = res.data[0].url;
                              unsavedCatImagesRef.current.add(nextUrl);
                              setImageUrl(nextUrl);
                              if (
                                prevUrl &&
                                prevUrl !== nextUrl &&
                                unsavedCatImagesRef.current.has(prevUrl)
                              ) {
                                unsavedCatImagesRef.current.delete(prevUrl);
                                void portalFetch('/uploads/images', {
                                  method: 'DELETE',
                                  body: JSON.stringify({ key: prevUrl }),
                                }).catch(() => undefined);
                              }
                            }
                          } catch (error) {
                            setErr((error as Error).message);
                          } finally {
                            setUploadingImg(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary">
                Suggested Spec Attributes (comma-separated)
              </label>
              <input
                value={attrs}
                onChange={(e) => setAttrs(e.target.value)}
                placeholder="Material, Origin, Warranty"
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border bg-background p-2.5 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
                className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-surface-warm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isCatReady}
                className="rounded-lg bg-brand-primary px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploadingImg
                  ? 'Uploading image...'
                  : submittingCat
                  ? 'Saving...'
                  : editingId
                  ? 'Save Changes'
                  : `Create ${selectedParent ? (selectedParent.parentId ? 'Child Category' : 'Subcategory') : 'Category'}`}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Category?"
        description="Categories referenced by products or nested subcategories/child categories cannot be deleted until products or children are reassigned."
        confirmLabel="Delete Category"
        tone="danger"
        onConfirm={() => void deleteCat()}
        onCancel={() => setDeleteId(null)}
      />
    </PortalShell>
  );
}
