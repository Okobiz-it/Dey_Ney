'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { extractYouTubeVideoId, getYouTubeEmbedUrl, getYouTubeThumbUrl } from '@/lib/youtube';
import { ProductImageItem } from '@/types/marketplace';
import { MOTION_EASE } from '../MotionPrimitives';

const ZOOM_FACTOR = 2.5;

interface LoupeState {
  active: boolean;
  x: number;
  y: number;
  frameW: number;
  frameH: number;
  drawW: number;
  drawH: number;
  offsetX: number;
  offsetY: number;
}

export function ProductDetailGallery({
  images,
  title,
}: {
  images: ProductImageItem[];
  title: string;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [loupe, setLoupe] = useState<LoupeState>({
    active: false,
    x: 0,
    y: 0,
    frameW: 0,
    frameH: 0,
    drawW: 0,
    drawH: 0,
    offsetX: 0,
    offsetY: 0,
  });

  const safeImages =
    images.length > 0 ? images : [{ url: '/images/product-placeholder.svg', isMain: true }];
  const activeImg = safeImages[selectedIdx] || safeImages[0];
  const activeVideoId =
    activeImg.type === 'video'
      ? activeImg.videoId || extractYouTubeVideoId(activeImg.url)
      : extractYouTubeVideoId(activeImg.url);
  const isActiveVideo = Boolean(activeVideoId);
  const resolvedActiveUrl = isActiveVideo
    ? getYouTubeThumbUrl(activeVideoId!)
    : resolveAssetUrl(activeImg.url);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      return;
    }
    const frame = frameRef.current;
    const img = imgRef.current;
    if (!frame || !img || !img.naturalWidth || !img.naturalHeight) return;

    const rect = frame.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Hide loupe when hovering outside frame bounds
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
      setLoupe((prev) => (prev.active ? { ...prev, active: false } : prev));
      return;
    }

    // Compute exact rendered object-contain rectangle so zoom matches pixels accurately
    const natRatio = img.naturalWidth / img.naturalHeight;
    const frameRatio = rect.width / rect.height;
    let drawW: number;
    let drawH: number;
    let offsetX: number;
    let offsetY: number;

    if (natRatio > frameRatio) {
      drawW = rect.width;
      drawH = rect.width / natRatio;
      offsetX = 0;
      offsetY = (rect.height - drawH) / 2;
    } else {
      drawH = rect.height;
      drawW = rect.height * natRatio;
      offsetY = 0;
      offsetX = (rect.width - drawW) / 2;
    }

    // Only activate when cursor is over the actual rendered image area
    if (x < offsetX || x > offsetX + drawW || y < offsetY || y > offsetY + drawH) {
      setLoupe((prev) => (prev.active ? { ...prev, active: false } : prev));
      return;
    }

    setLoupe({
      active: true,
      x,
      y,
      frameW: rect.width,
      frameH: rect.height,
      drawW,
      drawH,
      offsetX,
      offsetY,
    });
  };

  const handleMouseLeave = () => {
    setLoupe((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  const lensSize = loupe.frameW > 0 ? Math.max(100, Math.round((loupe.frameW / 5) * 1.2)) : 144;
  const lensLeft = Math.max(0, Math.min(loupe.frameW - lensSize, loupe.x - lensSize / 2));
  const lensTop = Math.max(0, Math.min(loupe.frameH - lensSize, loupe.y - lensSize / 2));
  const bgPosX = lensSize / 2 - (loupe.x - loupe.offsetX) * ZOOM_FACTOR;
  const bgPosY = lensSize / 2 - (loupe.y - loupe.offsetY) * ZOOM_FACTOR;

  return (
    <div className="rounded-lg border border-border bg-surface p-3 shadow-sm">
      <div
        ref={frameRef}
        onMouseMove={isActiveVideo ? undefined : handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`relative aspect-[4/3] w-full overflow-hidden rounded-md bg-surface-warm ${
          isActiveVideo ? '' : 'cursor-zoom-in'
        }`}
      >
        {isActiveVideo && activeVideoId ? (
          <iframe
            key={activeVideoId}
            src={getYouTubeEmbedUrl(activeVideoId)}
            title={activeImg.alt || `${title} video`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="relative z-10 h-full w-full border-0 bg-black"
          />
        ) : (
          <>
            <img
              src={resolvedActiveUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
            />
            <AnimatePresence mode="wait">
              <motion.img
                ref={imgRef}
                key={activeImg.url}
                src={resolvedActiveUrl}
                alt={activeImg.alt || title}
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: MOTION_EASE }}
                className="pointer-events-none relative z-10 h-full w-full select-none object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/images/product-placeholder.svg';
                }}
              />
            </AnimatePresence>

            {/* Square Magnifier Loupe (1/5 of frame width, zooms only hovered region) */}
            {loupe.active && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-15 border-2 border-[#fafafa] bg-surface-warm shadow-2xl ring-1 ring-[#19191a]/30"
                style={{
                  width: `${lensSize}px`,
                  height: `${lensSize}px`,
                  left: `${lensLeft}px`,
                  top: `${lensTop}px`,
                  backgroundImage: `url("${resolvedActiveUrl}")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: `${loupe.drawW * ZOOM_FACTOR}px ${loupe.drawH * ZOOM_FACTOR}px`,
                  backgroundPosition: `${bgPosX}px ${bgPosY}px`,
                  zIndex: 15,
                }}
              />
            )}
          </>
        )}

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onMouseEnter={handleMouseLeave}
              onClick={() => {
                handleMouseLeave();
                setSelectedIdx((i) => (i - 1 + safeImages.length) % safeImages.length);
              }}
              className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onMouseEnter={handleMouseLeave}
              onClick={() => {
                handleMouseLeave();
                setSelectedIdx((i) => (i + 1) % safeImages.length);
              }}
              className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        <span className="pointer-events-none absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {isActiveVideo ? (
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {selectedIdx + 1}/{safeImages.length}
        </span>
      </div>

      {safeImages.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {safeImages.map((img, i) => {
            const vidId =
              img.type === 'video' ? img.videoId || extractYouTubeVideoId(img.url) : extractYouTubeVideoId(img.url);
            const thumbUrl = vidId
              ? getYouTubeThumbUrl(vidId)
              : resolveAssetUrl(img.variants?.thumb || img.url);
            return (
              <button
                key={`${img.url}-${i}`}
                type="button"
                onClick={() => setSelectedIdx(i)}
                className={`relative h-16 w-20 shrink-0 overflow-hidden rounded border-2 transition-opacity ${
                  i === selectedIdx
                    ? 'border-brand-primary opacity-100'
                    : 'border-border opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={thumbUrl}
                  alt={`${title} preview ${i + 1}`}
                  className="h-full w-full object-cover"
                />
                {vidId && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow">
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
