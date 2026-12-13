'use client';

import { FolderPlus, ImagePlus, Pencil, X } from 'lucide-react';
import { ScrollableSelect } from '@/components/ScrollableSelect';
import { portalFetch, resolveAssetUrl } from '@/lib/api';

export interface CategoryItem {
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

export function CategoryModal(props: {
  editingId: string | null;
  selectedLevelLabel: string;
  selectedParent: CategoryItem | null | undefined;
  topLevel: CategoryItem[];
  subcategories: CategoryItem[];
  byId: Map<string, CategoryItem>;
  parentId: string;
  setParentId: (v: string) => void;
  name: string;
  setName: (v: string) => void;
  nameBn: string;
  setNameBn: (v: string) => void;
  displayOrder: string;
  setDisplayOrder: (v: string) => void;
  imageUrl: string;
  setImageUrl: (v: string) => void;
  attrs: string;
  setAttrs: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  uploadingImg: boolean;
  setUploadingImg: (v: boolean) => void;
  submittingCat: boolean;
  isCatReady: boolean;
  err: string | null;
  setErr: (v: string | null) => void;
  unsavedCatImagesRef: React.MutableRefObject<Set<string>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  const {
    editingId,
    selectedLevelLabel,
    selectedParent,
    topLevel,
    subcategories,
    byId,
    parentId,
    setParentId,
    name,
    setName,
    nameBn,
    setNameBn,
    displayOrder,
    setDisplayOrder,
    imageUrl,
    setImageUrl,
    attrs,
    setAttrs,
    description,
    setDescription,
    uploadingImg,
    setUploadingImg,
    submittingCat,
    isCatReady,
    err,
    setErr,
    unsavedCatImagesRef,
    onSubmit,
    onClose,
  } = props;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={editingId ? 'Edit Category' : 'Create Category'}
    >
      <form
        onSubmit={onSubmit}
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
            onClick={onClose}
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
            onClick={onClose}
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
  );
}
