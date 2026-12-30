'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin, MessageCircle, ShieldCheck } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { PromotionItem } from '@/types/marketplace';
import { MarketplaceSearchBar } from '@/components/MarketplaceSearchBar';
import { MOTION_EASE } from '@/components/MotionPrimitives';

interface HeroSlide {
  id: string;
  imageUrl: string;
  heading: string;
  headingAccent?: string;
  subheading: string;
}

export function HomeHeroBanner({ promotions }: { promotions?: PromotionItem[] }) {
  const { lang, t } = useLanguage();
  const [activeIdx, setActiveIdx] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [paused, setPaused] = useState(false);

  const slides: HeroSlide[] = useMemo(() => {
    const heroPromos = (promotions || []).filter(
      (p) => p.placement === 'hero' && Boolean(p.imageUrl && p.imageUrl.trim())
    );
    if (heroPromos.length > 0) {
      return heroPromos.map((p) => {
        const heading =
          lang === 'bn'
            ? p.titleBn?.trim() || p.title?.trim() || t.hero.title
            : p.title?.trim() || p.titleBn?.trim() || t.hero.title;
        const subheading =
          lang === 'bn'
            ? p.subtitleBn?.trim() || p.subtitle?.trim() || t.hero.subtitle
            : p.subtitle?.trim() || p.subtitleBn?.trim() || t.hero.subtitle;
        return {
          id: p._id,
          imageUrl: resolveAssetUrl(p.imageUrl),
          heading,
          subheading,
        };
      });
    }
    return [
      {
        id: 'default-hero',
        imageUrl: '/images/hero-banner.jpg',
        heading: t.hero.title,
        headingAccent: t.hero.titleAccent,
        subheading: t.hero.subtitle,
      },
    ];
  }, [promotions, lang, t.hero.title, t.hero.titleAccent, t.hero.subtitle]);

  const safeIdx = activeIdx >= slides.length ? 0 : activeIdx;
  const activeSlide = slides[safeIdx] || slides[0];
  const hasMultiple = slides.length > 1;

  useEffect(() => {
    if (!hasMultiple || paused) return;
    const timer = window.setInterval(() => {
      setHasInteracted(true);
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [hasMultiple, paused, slides.length]);

  return (
    <div
      className="relative left-1/2 -ml-[50vw] -mt-3 w-[100vw] max-w-[100vw] overflow-x-clip"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <section className="relative flex min-h-[255px] items-center overflow-visible border-b border-[#545659]/40 bg-[#19191a] pb-10 pt-7 text-[#fafafa] sm:min-h-[430px] sm:py-16 lg:min-h-[470px]">
        {/* Full-bleed stretched background image + dark readability scrim */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <AnimatePresence mode="sync" initial={false}>
            <motion.img
              key={activeSlide.id}
              src={activeSlide.imageUrl}
              alt={activeSlide.heading}
              loading="eager"
              decoding="async"
              fetchPriority={safeIdx === 0 ? 'high' : 'auto'}
              initial={hasInteracted ? { opacity: 0, scale: 1.03 } : false}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: MOTION_EASE }}
              className="absolute inset-0 h-full w-full object-cover object-[78%_center] sm:object-center"
            />
          </AnimatePresence>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#090a0b]/55 via-[#090a0b]/20 to-transparent sm:bg-[linear-gradient(to_right,rgba(9,10,11,0.58)_0%,rgba(9,10,11,0.20)_38%,transparent_58%)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_50%,rgba(255,255,255,0.10),transparent_58%)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#090a0b]/20 via-transparent to-transparent sm:from-transparent"
          />
        </div>

        {/* Foreground Content (Heading + Subheading slide; Search + 3 Trust Texts stay fixed) */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-3 sm:space-y-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.4, ease: MOTION_EASE }}
                className="space-y-2 sm:space-y-4"
              >
                <h1 className="whitespace-pre-line text-[20px] font-extrabold leading-[1.18] tracking-tight text-[#fafafa] drop-shadow-sm sm:text-3xl lg:text-[38px] xl:text-[42px] sm:leading-[1.15]">
                  {activeSlide.heading}
                  {activeSlide.headingAccent ? (
                    <>
                      {' '}
                      <span className="text-[#d5d6d7]">{activeSlide.headingAccent}</span>
                    </>
                  ) : null}
                </h1>

                <p className="max-w-xl whitespace-pre-line text-xs leading-relaxed text-[#e5e5e6] drop-shadow-sm sm:text-base">
                  {activeSlide.subheading}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Persistent Search Bar across all banners */}
            <div className="relative z-30 pt-2">
              <MarketplaceSearchBar variant="hero" />
            </div>

            {/* Persistent Bottom 3 Trust Texts across all banners (always single line on mobile) */}
            <div className="flex flex-nowrap items-center gap-x-2.5 pt-1 text-[9.5px] font-medium text-[#e5e5e6] drop-shadow-sm sm:gap-x-5 sm:pt-2 sm:text-xs">
              <span className="inline-flex min-w-0 shrink-0 items-center gap-1 whitespace-nowrap sm:gap-1.5">
                <MapPin className="h-3 w-3 shrink-0 text-[#fafafa]/90 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                {t.hero.trust1}
              </span>
              <span className="inline-flex min-w-0 shrink-0 items-center gap-1 whitespace-nowrap sm:gap-1.5">
                <ShieldCheck className="h-3 w-3 shrink-0 text-[#fafafa]/90 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                {t.hero.trust2}
              </span>
              <span className="inline-flex min-w-0 shrink-0 items-center gap-1 whitespace-nowrap sm:gap-1.5">
                <MessageCircle className="h-3 w-3 shrink-0 text-[#fafafa]/90 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                {t.hero.trust3}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Indicator Dots when multiple banners exist */}
        {hasMultiple && (
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to banner ${idx + 1}`}
                onClick={() => {
                  setHasInteracted(true);
                  setActiveIdx(idx);
                }}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIdx ? 'w-6 bg-[#fafafa]' : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
