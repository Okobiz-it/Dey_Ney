'use client';

import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderTree, Plus, Search } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { portalFetch } from '@/lib/api';
import { CategoryItem, CategoryModal } from './CategoryModal';
import { CategoryTreeRow } from './CategoryTreeRow';

export function AdminCategoriesClient() {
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

  const { data } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () =>
      portalFetch<{ categories: CategoryItem[] }>('/categories?includeInactive=true').then(
        (r) => r.data.categories
      ),
  });

  const categories = useMemo(() => data || [], [data]);

  const { topLevel, subcategories, childCategories, brands, models, byId, childrenByParent } = useMemo(() => {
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
    const brandList: CategoryItem[] = [];
    const modelList: CategoryItem[] = [];

    roots.forEach((r) => {
      (grouped.get(String(r._id)) || []).forEach((s) => {
        subs.push(s);
        (grouped.get(String(s._id)) || []).forEach((ch) => {
          children.push(ch);
          (grouped.get(String(ch._id)) || []).forEach((b) => {
            brandList.push(b);
            (grouped.get(String(b._id)) || []).forEach((m) => {
              modelList.push(m);
            });
          });
        });
      });
    });

    return {
      topLevel: roots,
      subcategories: subs,
      childCategories: children,
      brands: brandList,
      models: modelList,
      byId: map,
      childrenByParent: grouped,
    };
  }, [categories]);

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

  const selectedParent = parentId ? byId.get(parentId) : null;
  const getDepth = (node: CategoryItem | null | undefined): number => {
    let d = 0;
    let cur = node;
    const seen = new Set<string>();
    while (cur?.parentId && d < 10) {
      const pid = String(cur.parentId);
      if (seen.has(pid)) break;
      seen.add(pid);
      d += 1;
      cur = byId.get(pid);
    }
    return d;
  };
  const selectedLevelLabel = !selectedParent
    ? 'Level 1 · Main Category'
    : getDepth(selectedParent) === 0
    ? 'Level 2 · Subcategory'
    : getDepth(selectedParent) === 1
    ? 'Level 3 · Child Category'
    : getDepth(selectedParent) === 2
    ? 'Level 4 · Brand'
    : 'Level 5 · Model';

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
      imageUrl: imageUrl || (editingId ? '' : undefined),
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

  return (
    <PortalShell portalKind="admin">
      <div className="w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3.5 shadow-sm sm:px-6 sm:py-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-primary">
              <FolderTree className="h-5 w-5 text-brand-primary" />
              Category Hierarchy Manager
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Organize marketplace taxonomy across 5 levels: Categories, Subcategories, Child Categories, Brands, and Models.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-semibold text-brand-primary">
              {topLevel.length} Categories
            </span>
            <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800">
              {subcategories.length} Subcategories
            </span>
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-800">
              {childCategories.length} Child
            </span>
            <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800">
              {brands.length} Brands
            </span>
            <span className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 font-semibold text-violet-800">
              {models.length} Models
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

        <div className="w-full space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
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
            <div className="space-y-3">
              {topLevel.map((root) => (
                <CategoryTreeRow
                  key={root._id}
                  cat={root}
                  depth={0}
                  search={search}
                  expandedIds={expandedIds}
                  childrenByParent={childrenByParent}
                  matchesSearch={matchesSearch}
                  onToggleExpand={toggleExpand}
                  onAddChild={(pid) => openCreateModal(pid)}
                  onEdit={startEdit}
                  onToggleActive={(c) => void toggleActive(c)}
                  onDelete={(id) => setDeleteId(id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <CategoryModal
          editingId={editingId}
          selectedLevelLabel={selectedLevelLabel}
          selectedParent={selectedParent}
          byId={byId}
          name={name}
          setName={setName}
          nameBn={nameBn}
          setNameBn={setNameBn}
          displayOrder={displayOrder}
          setDisplayOrder={setDisplayOrder}
          imageUrl={imageUrl}
          setImageUrl={setImageUrl}
          attrs={attrs}
          setAttrs={setAttrs}
          description={description}
          setDescription={setDescription}
          uploadingImg={uploadingImg}
          setUploadingImg={setUploadingImg}
          submittingCat={submittingCat}
          isCatReady={isCatReady}
          err={err}
          setErr={setErr}
          unsavedCatImagesRef={unsavedCatImagesRef}
          onSubmit={submitCategory}
          onClose={() => {
            setModalOpen(false);
            resetForm();
          }}
        />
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
