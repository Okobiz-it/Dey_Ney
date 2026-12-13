'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { ProductImageItem } from '@/types/marketplace';
import { MOTION_EASE } from '../MotionPrimitives';

export function ProductDetailGallery({
  images,
  title,
}: {
  images: ProductImageItem[];
  title: string;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const safeImages =
    images.length > 0 ? images : [{ url: '/images/product-placeholder.svg', isMain: true }];
  const activeImg = safeImages[selectedIdx] || safeImages[0];

  return (
    <div className="rounded-lg border border-border bg-surface p-3 shadow-sm">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-surface-warm">
        <img
          src={resolveAssetUrl(activeImg.url)}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
        />
        <AnimatePresence mode="wait">
          <motion.img
            key={activeImg.url}
            src={resolveAssetUrl(activeImg.url)}
            alt={activeImg.alt || title}
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: MOTION_EASE }}
            className="relative z-10 h-full w-full object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = '/images/product-placeholder.svg';
            }}
          />
        </AnimatePresence>

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={() => setSelectedIdx((i) => (i - 1 + safeImages.length) % safeImages.length)}
              className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={() => setSelectedIdx((i) => (i + 1) % safeImages.length)}
              className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        <span className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          {selectedIdx + 1}/{safeImages.length}
        </span>
      </div>

      {safeImages.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {safeImages.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              onClick={() => setSelectedIdx(i)}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded border-2 transition-opacity ${
                i === selectedIdx
                  ? 'border-brand-primary opacity-100'
                  : 'border-border opacity-70 hover:opacity-100'
              }`}
            >
              <img
                src={resolveAssetUrl(img.variants?.thumb || img.url)}
                alt={`${title} preview ${i + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
