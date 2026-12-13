'use client';

import { GripVertical, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { portalFetch, resolveAssetUrl } from '@/lib/api';
import { UploadedImage } from './ProductFormDraftModals';

export function ProductFormImagesCard({
  images,
  setImages,
  uploading,
  draggedImgIdx,
  setDraggedImgIdx,
  dragOverImgIdx,
  setDragOverImgIdx,
  userTouchedRef,
  unsavedImageKeysRef,
  uploadImageFiles,
  handleImageUpload,
}: {
  images: UploadedImage[];
  setImages: React.Dispatch<React.SetStateAction<UploadedImage[]>>;
  uploading: boolean;
  draggedImgIdx: number | null;
  setDraggedImgIdx: (v: number | null) => void;
  dragOverImgIdx: number | null;
  setDragOverImgIdx: (v: number | null) => void;
  userTouchedRef: React.MutableRefObject<boolean>;
  unsavedImageKeysRef: React.MutableRefObject<Set<string>>;
  uploadImageFiles: (fileList: FileList | null) => Promise<void>;
  handleImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
}) {
  return (
    <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-bold text-ink-primary">Product Images</h2>
          <p className="text-[11px] text-ink-secondary">
            JPEG, PNG, or WebP up to 5MB (max 3 - 1024×768px)
          </p>
        </div>
        <span className="rounded bg-surface-warm px-2 py-0.5 text-[11px] font-bold text-ink-secondary">
          {images.length}/3
        </span>
      </div>

      {images.length > 0 && (
        <div className="mb-3 space-y-2">
          {images.length > 1 && (
            <p className="text-[11px] font-medium text-ink-secondary">
              Drag images to reorder how they appear on the product page.
            </p>
          )}
          <div className="grid grid-cols-3 gap-2.5">
            {images.map((img, idx) => (
              <div
                key={`${img.url}-${idx}`}
                draggable
                onDragStart={(e) => {
                  setDraggedImgIdx(idx);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverImgIdx !== idx) setDragOverImgIdx(idx);
                }}
                onDragLeave={() => {
                  if (dragOverImgIdx === idx) setDragOverImgIdx(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (draggedImgIdx === null || draggedImgIdx === idx) {
                    setDraggedImgIdx(null);
                    setDragOverImgIdx(null);
                    return;
                  }
                  userTouchedRef.current = true;
                  setImages((prev) => {
                    const next = [...prev];
                    const [moved] = next.splice(draggedImgIdx, 1);
                    next.splice(idx, 0, moved);
                    return next;
                  });
                  setDraggedImgIdx(null);
                  setDragOverImgIdx(null);
                }}
                onDragEnd={() => {
                  setDraggedImgIdx(null);
                  setDragOverImgIdx(null);
                }}
                className={`relative cursor-grab overflow-hidden rounded-lg border bg-background p-1.5 transition-all active:cursor-grabbing ${
                  dragOverImgIdx === idx && draggedImgIdx !== idx
                    ? 'border-brand-primary ring-2 ring-brand-primary/30'
                    : draggedImgIdx === idx
                    ? 'border-brand-primary opacity-50'
                    : 'border-border'
                }`}
              >
                <span
                  title="Drag to reorder"
                  className="absolute left-2.5 top-2.5 z-10 rounded bg-black/55 p-0.5 text-white backdrop-blur-sm"
                >
                  <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <img
                  src={resolveAssetUrl(img.variants?.thumb || img.url)}
                  alt={img.alt || 'Upload preview'}
                  draggable={false}
                  className="aspect-square w-full rounded object-cover"
                />
                <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) =>
                        prev.map((item, i) => ({ ...item, isMain: i === idx }))
                      )
                    }
                    className={`rounded px-1.5 py-0.5 font-semibold ${
                      img.isMain
                        ? 'bg-brand-primary text-white'
                        : 'bg-surface-warm text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {img.isMain ? 'Main' : 'Set Main'}
                  </button>
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => {
                      const target = images[idx];
                      setImages((prev) => {
                        const next = prev.filter((_, i) => i !== idx);
                        if (next.length > 0 && !next.some((item) => item.isMain)) {
                          next[0] = { ...next[0], isMain: true };
                        }
                        return next;
                      });
                      const deleteKey = target?.key || target?.url;
                      if (deleteKey && unsavedImageKeysRef.current.has(deleteKey)) {
                        unsavedImageKeysRef.current.delete(deleteKey);
                        void portalFetch('/uploads/images', {
                          method: 'DELETE',
                          body: JSON.stringify({ key: deleteKey }),
                        }).catch(() => undefined);
                      }
                    }}
                    className="rounded p-1 text-danger hover:bg-rose-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {images.length < 3 && (
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!uploading && e.dataTransfer.files?.length) {
              void uploadImageFiles(e.dataTransfer.files);
            }
          }}
          className={`group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#CBD5E1] bg-background px-4 text-center transition-colors hover:border-brand-primary hover:bg-surface-warm/70 ${
            images.length === 0 ? 'py-9' : 'py-5'
          }`}
        >
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-brand-primary" aria-hidden="true" />
          ) : (
            <ImagePlus
              className="h-8 w-8 text-brand-primary transition-transform group-hover:scale-105"
              aria-hidden="true"
            />
          )}
          <span className="text-xs font-bold text-ink-primary">
            {uploading ? 'Uploading...' : 'Click to upload image'}
          </span>
          <span className="text-[11px] text-ink-secondary">
            Drag &amp; drop or click to browse ({3 - images.length} remaining)
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading || images.length >= 3}
            onChange={handleImageUpload}
            className="hidden"
          />
        </label>
      )}
    </section>
  );
}
