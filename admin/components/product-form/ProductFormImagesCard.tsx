'use client';

import { useState } from 'react';
import { GripVertical, ImagePlus, Loader2, Play, Trash2 } from 'lucide-react';
import { portalFetch, resolveAssetUrl } from '@/lib/api';
import { extractYouTubeVideoId, getYouTubeThumbUrl, getYouTubeWatchUrl } from '@/lib/youtube';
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
  const [youtubeInput, setYoutubeInput] = useState('');
  const [youtubeError, setYoutubeError] = useState<string | null>(null);

  const handleAddYouTubeVideo = () => {
    setYoutubeError(null);
    if (images.length >= 5) {
      setYoutubeError('Maximum 5 photos/videos allowed.');
      return;
    }
    const videoId = extractYouTubeVideoId(youtubeInput);
    if (!videoId) {
      setYoutubeError('Please enter a valid YouTube video URL.');
      return;
    }
    if (images.some((item) => (item.videoId || extractYouTubeVideoId(item.url)) === videoId)) {
      setYoutubeError('This video is already added.');
      return;
    }
    const thumb = getYouTubeThumbUrl(videoId);
    userTouchedRef.current = true;
    setImages((prev) =>
      [
        ...prev,
        {
          url: getYouTubeWatchUrl(videoId),
          type: 'video' as const,
          videoId,
          alt: 'YouTube video',
          isMain: prev.length === 0,
          variants: { thumb, medium: thumb },
        },
      ].slice(0, 5)
    );
    setYoutubeInput('');
  };

  return (
    <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-bold text-ink-primary">Product Images &amp; Videos</h2>
          <p className="text-[11px] text-ink-secondary">
            JPEG, PNG, WebP up to 5MB or YouTube URL (max 5)
          </p>
        </div>
        <span className="rounded bg-surface-warm px-2 py-0.5 text-[11px] font-bold text-ink-secondary">
          {images.length}/5
        </span>
      </div>

      {images.length > 0 && (
        <div className="mb-3 space-y-2">
          {images.length > 1 && (
            <p className="text-[11px] font-medium text-ink-secondary">
              Drag images or videos to reorder how they appear on the product page.
            </p>
          )}
          <div className="grid grid-cols-3 gap-2.5">
            {images.map((img, idx) => {
              const videoId =
                img.type === 'video'
                  ? img.videoId || extractYouTubeVideoId(img.url)
                  : extractYouTubeVideoId(img.url);
              const isVideo = Boolean(videoId);
              const thumbSrc = videoId
                ? getYouTubeThumbUrl(videoId)
                : resolveAssetUrl(img.variants?.thumb || img.url);
              return (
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
                  <div className="relative">
                    <img
                      src={thumbSrc}
                      alt={img.alt || (isVideo ? 'YouTube video' : 'Upload preview')}
                      draggable={false}
                      className="aspect-square w-full rounded object-cover"
                    />
                    {isVideo && (
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded bg-black/25">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-white shadow">
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        userTouchedRef.current = true;
                        setImages((prev) =>
                          prev.map((item, i) => ({ ...item, isMain: i === idx }))
                        );
                      }}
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
                      aria-label={isVideo ? 'Remove video' : 'Remove image'}
                      onClick={() => {
                        const target = images[idx];
                        const targetIsVideo =
                          target?.type === 'video' || Boolean(extractYouTubeVideoId(target?.url));
                        userTouchedRef.current = true;
                        setImages((prev) => {
                          const next = prev.filter((_, i) => i !== idx);
                          if (next.length > 0 && !next.some((item) => item.isMain)) {
                            next[0] = { ...next[0], isMain: true };
                          }
                          return next;
                        });
                        if (!targetIsVideo) {
                          const deleteKey = target?.key || target?.url;
                          if (deleteKey && unsavedImageKeysRef.current.has(deleteKey)) {
                            unsavedImageKeysRef.current.delete(deleteKey);
                            void portalFetch('/uploads/images', {
                              method: 'DELETE',
                              body: JSON.stringify({ key: deleteKey }),
                            }).catch(() => undefined);
                          }
                        }
                      }}
                      className="rounded p-1 text-danger hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {images.length < 5 && (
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
            Drag &amp; drop or click to browse ({5 - images.length} remaining)
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading || images.length >= 5}
            onChange={handleImageUpload}
            className="hidden"
          />
        </label>
      )}

      {images.length < 5 && (
        <div className="mt-3 space-y-1.5">
          <label
            htmlFor="admin-youtube-url"
            className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
          >
            <Play className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
            YouTube Video URL (Optional)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="admin-youtube-url"
              type="url"
              placeholder="https://www.youtube.com/watch?v=..."
              value={youtubeInput}
              onChange={(e) => {
                setYoutubeInput(e.target.value);
                if (youtubeError) setYoutubeError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddYouTubeVideo();
                }
              }}
              className="min-h-[38px] w-full flex-1 rounded-lg border border-border bg-background px-3 text-xs text-ink-primary placeholder:text-ink-secondary focus:border-brand-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddYouTubeVideo}
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg bg-brand-primary px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-secondary"
            >
              Add
            </button>
          </div>
          {youtubeError && (
            <p className="text-[11px] font-medium text-danger">{youtubeError}</p>
          )}
        </div>
      )}
    </section>
  );
}
