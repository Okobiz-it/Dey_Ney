'use client';

import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Play,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { prepareRichHtmlForDisplay } from '@/lib/sanitizeHtml';
import { extractYouTubeVideoId, getYouTubeEmbedUrl, getYouTubeThumbUrl } from '@/lib/youtube';
import { ADMIN_CONDITION_LABELS, ConditionIcon } from './ConditionIcon';

export function AdminProductGalleryAndInfo({
  product,
  display,
  images,
  activeImg,
  selectedIdx,
  setSelectedIdx,
  specs,
  isFree,
  isOfficialProduct,
  formattedListedDate,
}: {
  product: any;
  display: any;
  images: any[];
  activeImg: any;
  selectedIdx: number;
  setSelectedIdx: React.Dispatch<React.SetStateAction<number>>;
  specs: [string, unknown][];
  isFree: boolean;
  isOfficialProduct: boolean;
  formattedListedDate: string | null;
}) {
  const activeVideoId = activeImg
    ? activeImg.type === 'video'
      ? activeImg.videoId || extractYouTubeVideoId(activeImg.url)
      : extractYouTubeVideoId(activeImg.url)
    : null;

  return (
    <div className="space-y-5 lg:col-span-8">
      <div className="rounded border border-border bg-surface p-3 shadow-sm">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded bg-surface-warm">
          {activeImg ? (
            activeVideoId ? (
              <iframe
                key={activeVideoId}
                src={getYouTubeEmbedUrl(activeVideoId)}
                title={activeImg.alt || `${display.title} video`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="relative z-10 h-full w-full border-0 bg-black"
              />
            ) : (
              <>
                <img
                  src={resolveAssetUrl(activeImg.url)}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
                />
                <img
                  src={resolveAssetUrl(activeImg.url)}
                  alt={activeImg.alt || display.title}
                  className="relative z-10 h-full w-full object-contain"
                />
              </>
            )
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-ink-secondary">
              No image uploaded
            </div>
          )}

          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => setSelectedIdx((i) => (i - 1 + images.length) % images.length)}
                className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => setSelectedIdx((i) => (i + 1) % images.length)}
                className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {images.length > 0 && (
            <span className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
              {activeVideoId ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {selectedIdx + 1}/{images.length}
            </span>
          )}
        </div>

        {images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {images.map((img: any, idx: number) => {
              const vidId =
                img.type === 'video'
                  ? img.videoId || extractYouTubeVideoId(img.url)
                  : extractYouTubeVideoId(img.url);
              const thumbUrl = vidId
                ? getYouTubeThumbUrl(vidId)
                : resolveAssetUrl(img.variants?.thumb || img.url);
              return (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`relative h-16 w-20 shrink-0 overflow-hidden rounded border-2 transition-opacity ${
                    idx === selectedIdx
                      ? 'border-brand-primary opacity-100'
                      : 'border-border opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={thumbUrl}
                    alt={`Thumbnail ${idx + 1}`}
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

      <div className="space-y-5 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div>
          {(isFree || isOfficialProduct) && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {isFree && (
                <span
                  title="CSR · Give for Free"
                  className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm"
                >
                  <img
                    src="/images/csr-badge.webp"
                    alt="CSR Give for Free"
                    className="h-5 w-auto object-contain"
                  />
                </span>
              )}
              {isOfficialProduct && display?.priceType !== 'on_request' && (
                <span
                  title="DeyNey Official Product"
                  className="inline-flex items-center rounded border border-border bg-surface px-2 py-1 shadow-sm"
                >
                  <img
                    src="/images/dnm-badge.png"
                    alt="DeyNey Official"
                    className="h-5 w-auto object-contain"
                  />
                </span>
              )}
            </div>
          )}

          {(product.categoryId?.name || product.subcategoryId?.name) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-brand-primary">
              {product.categoryId?.name && <span>{product.categoryId.name}</span>}
              {product.subcategoryId?.name && (
                <>
                  <span className="text-ink-secondary">/</span>
                  <span>{product.subcategoryId.name}</span>
                </>
              )}
            </div>
          )}

          <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-ink-primary sm:text-2xl">
            {display.title}
          </h1>

          {(formattedListedDate || display.condition || product.condition) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-secondary">
              {formattedListedDate && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                  Listed on: {formattedListedDate}
                </span>
              )}
              {formattedListedDate && (display.condition || product.condition) && (
                <span className="hidden h-3.5 w-px bg-border sm:inline-block" aria-hidden="true" />
              )}
              {(display.condition || product.condition) && (
                <span className="inline-flex items-center gap-1.5">
                  <ConditionIcon
                    condition={display.condition || product.condition}
                    className="h-4 w-4 text-brand-primary"
                  />
                  <span>
                    Condition:{' '}
                    <strong className="font-semibold text-ink-primary">
                      {ADMIN_CONDITION_LABELS[display.condition || product.condition] ||
                        display.condition ||
                        product.condition}
                    </strong>
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        {display.shortDescription &&
          display.shortDescription.trim() !== String(display.description || '').trim() && (
            <p className="rounded border border-border bg-surface-warm/60 px-4 py-3 text-sm font-medium text-ink-primary">
              {display.shortDescription}
            </p>
          )}

        {specs.length > 0 && (
          <div className="border-t border-border pt-5">
            <h2 className="mb-3 text-sm font-bold text-ink-primary">Specifications</h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              {specs.map(([k, v]) => (
                <div
                  key={k}
                  className="rounded border border-border/80 bg-background/70 px-3.5 py-2.5"
                >
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    {k}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink-primary">{String(v)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="space-y-4 border-t border-border pt-5">
          <div>
            <h2 className="text-sm font-bold text-ink-primary">Full Description</h2>
            <div
              className="rich-content mt-2 text-sm leading-relaxed text-ink-secondary"
              dangerouslySetInnerHTML={{
                __html: prepareRichHtmlForDisplay(display.description || ''),
              }}
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 rounded border border-border bg-surface-warm/60 px-3.5 py-2.5">
              <Truck className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                  Delivery
                </p>
                <p className="text-xs font-semibold text-ink-primary">
                  {display.deliveryAvailable !== false
                    ? 'Courier / Delivery Available Across Bangladesh'
                    : 'Direct Pickup Only'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded border border-border bg-surface-warm/60 px-3.5 py-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                  Warranty
                </p>
                <p className="text-xs font-semibold text-ink-primary">
                  {display.hasWarranty && display.warrantyDays
                    ? `${display.warrantyDays} Days Warranty`
                    : 'No Warranty'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
