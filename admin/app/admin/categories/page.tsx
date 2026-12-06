'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { portalFetch, resolveAssetUrl } from '@/lib/api';

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [parentId, setParentId] = useState('');
  const [description, setDescription] = useState('');
  const [attrs, setAttrs] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => portalFetch<{ categories: any[] }>('/categories?includeInactive=true').then((r) => r.data.categories),
  });

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await portalFetch('/categories', {
        method: 'POST',
        body: JSON.stringify({
          name,
          nameBn: nameBn || undefined,
          parentId: parentId || null,
          description: description || undefined,
          imageUrl: imageUrl || undefined,
          displayOrder: Number(displayOrder) || 0,
          attributeSchema: attrs
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setName('');
      setNameBn('');
      setDescription('');
      setAttrs('');
      setImageUrl('');
      setMsg('Category created.');
      void qc.invalidateQueries({ queryKey: ['admin-categories'] });
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  const toggleActive = async (cat: any) => {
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
      void qc.invalidateQueries({ queryKey: ['admin-categories'] });
    } catch (error) {
      setDeleteId(null);
      setErr((error as Error).message);
    }
  };

  const categories = data || [];
  const parents = categories.filter((c) => !c.parentId);

  return (
    <PortalShell portalKind="admin">
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={createCategory} className="space-y-3 rounded-xl border border-border bg-surface p-5 lg:col-span-4 lg:self-start">
          <h1 className="text-lg font-bold text-ink-primary">Add Category</h1>
          {msg && <p className="rounded bg-emerald-50 p-2 text-xs text-emerald-900">{msg}</p>}
          {err && <p className="rounded bg-rose-50 p-2 text-xs text-rose-800">{err}</p>}

          <div>
            <label className="block text-xs font-semibold">Category Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Bangla Name</label>
            <input
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Parent Category</label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3 text-sm"
            >
              <option value="">Top-Level Category</option>
              {parents.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold">Display Order</label>
            <input
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Suggested Spec Attributes (comma-separated)</label>
            <input
              value={attrs}
              onChange={(e) => setAttrs(e.target.value)}
              placeholder="Material, Origin, Warranty"
              className="mt-1 min-h-[38px] w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Category Image</label>
            <div className="mt-1 flex items-center gap-3">
              {imageUrl && (
                <img
                  src={resolveAssetUrl(imageUrl)}
                  alt="Category preview"
                  className="h-11 w-11 rounded border border-border object-cover"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-border bg-background px-3 py-2 text-xs font-semibold text-ink-primary hover:border-brand-primary">
                <ImagePlus className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                {uploadingImg ? 'Uploading...' : 'Upload Image'}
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
                    try {
                      const fd = new FormData();
                      fd.append('images', file);
                      const res = await portalFetch<{ url: string }[]>('/uploads/images', {
                        method: 'POST',
                        body: fd,
                      });
                      if (res.data?.[0]?.url) setImageUrl(res.data[0].url);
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
          <div>
            <label className="block text-xs font-semibold">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-brand-primary py-2.5 text-xs font-semibold text-white"
          >
            Create Category
          </button>
        </form>

        <div className="portal-table-wrap rounded-xl border border-border bg-surface lg:col-span-8">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-ink-secondary">
                <th scope="col" className="p-3">Category</th>
                <th scope="col" className="p-3">Slug</th>
                <th scope="col" className="p-3">Type</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {categories.map((cat) => (
                <tr key={cat._id}>
                  <td className="p-3 font-semibold text-ink-primary">
                    {cat.name} {cat.nameBn ? `(${cat.nameBn})` : ''}
                  </td>
                  <td className="p-3 text-ink-secondary">{cat.slug}</td>
                  <td className="p-3">{cat.parentId ? 'Subcategory' : 'Parent'}</td>
                  <td className="p-3">{cat.isActive ? 'Active' : 'Archived'}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => void toggleActive(cat)}
                      className="font-semibold text-brand-primary hover:underline"
                    >
                      {cat.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(cat._id)}
                      className="font-semibold text-danger hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Category?"
        description="Categories referenced by products or subcategories cannot be deleted until products are reassigned."
        confirmLabel="Delete Category"
        onConfirm={() => void deleteCat()}
        onCancel={() => setDeleteId(null)}
      />
    </PortalShell>
  );
}
