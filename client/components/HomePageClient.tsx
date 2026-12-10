'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgePercent,
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
  Tag,
} from 'lucide-react';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { useLanguage } from '@/lib/i18n';
import { ProductCard } from '@/components/ProductCard';
import { HomeClientSections } from '@/components/HomeClientSections';
import { CategoryCarousel } from '@/components/CategoryCarousel';
import { FadeInSection, MOTION_EASE } from '@/components/MotionPrimitives';
import { MarketplaceSearchBar } from '@/components/MarketplaceSearchBar';

interface HomePageClientProps {
  latestProducts: ProductItem[];
  featuredProducts: ProductItem[];
  greatDealsProducts: ProductItem[];
  categories: CategoryItem[];
}

function ViewAllButton({ href, label }: { href: string; label: string }) {
  return (
    <div className="mt-5 flex justify-center sm:mt-7">
      <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
        <Link
          href={href}
          className="group inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[#ADB5BD] bg-surface px-5 py-2 text-xs font-bold text-ink-primary shadow-sm transition-colors hover:border-brand-primary hover:bg-brand-primary hover:text-[#F8F9FA] hover:shadow-md sm:min-h-[44px] sm:px-7 sm:py-2.5 sm:text-sm"
        >
          <span>{label}</span>
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </motion.div>
    </div>
  );
}

function HeroVectorBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Fine architectural graphite grid */}
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(248,249,250,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(248,249,250,0.14) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Ambient silver & slate light orbs */}
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.16, 0.28, 0.16] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#CED4DA]/20 blur-3xl"
      />
      <motion.div
        animate={{ scale: [1, 1.08, 1], x: [0, 18, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-28 left-1/4 h-80 w-80 rounded-full bg-[#ADB5BD]/15 blur-3xl"
      />

      {/* Flowing architectural platinum vector curves */}
      <svg
        viewBox="0 0 1440 420"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-35"
      >
        <motion.path
          d="M-80 340 C 260 240, 520 420, 860 280 C 1120 175, 1300 220, 1520 120"
          stroke="url(#heroWaveSilver)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
          animate={{ pathOffset: [0, 1] }}
          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        />
        <motion.path
          d="M-60 390 C 310 290, 620 450, 960 320 C 1200 225, 1360 270, 1540 190"
          stroke="url(#heroWaveSlate)"
          strokeWidth="1.2"
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <defs>
          <linearGradient id="heroWaveSilver" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8F9FA" stopOpacity="0" />
            <stop offset="45%" stopColor="#F8F9FA" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ADB5BD" stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id="heroWaveSlate" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#CED4DA" stopOpacity="0.12" />
            <stop offset="50%" stopColor="#E9ECEF" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#ADB5BD" stopOpacity="0.12" />
          </linearGradient>
        </defs>
      </svg>

      {/* Subtle rotating architectural ring left */}
      <motion.svg
        width="210"
        height="210"
        viewBox="0 0 210 210"
        fill="none"
        animate={{ rotate: 360 }}
        transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
        className="absolute -left-16 top-6 opacity-20"
      >
        <circle cx="105" cy="105" r="96" stroke="#DEE2E6" strokeWidth="1" strokeDasharray="5 9" />
        <circle cx="105" cy="105" r="68" stroke="#ADB5BD" strokeWidth="1" strokeOpacity="0.6" />
        <rect
          x="78"
          y="78"
          width="54"
          height="54"
          rx="6"
          transform="rotate(45 105 105)"
          stroke="#F8F9FA"
          strokeWidth="1"
          strokeOpacity="0.4"
        />
      </motion.svg>

      {/* Floating geometric diamond accent */}
      <motion.svg
        width="56"
        height="56"
        viewBox="0 0 56 56"
        fill="none"
        animate={{ y: [0, -10, 0], rotate: [0, 8, 0] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-[48%] top-8 hidden opacity-30 lg:block"
      >
        <path d="M28 4 L52 28 L28 52 L4 28 Z" stroke="#DEE2E6" strokeWidth="1.5" />
        <path d="M28 14 L42 28 L28 42 L14 28 Z" fill="#F8F9FA" fillOpacity="0.14" />
      </motion.svg>

      {/* Floating dotted cluster */}
      <motion.svg
        width="96"
        height="64"
        viewBox="0 0 96 64"
        fill="none"
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-8 left-[44%] hidden opacity-25 lg:block"
      >
        {Array.from({ length: 18 }).map((_, idx) => {
          const col = idx % 6;
          const row = Math.floor(idx / 6);
          return (
            <circle
              key={idx}
              cx={8 + col * 16}
              cy={10 + row * 18}
              r="2"
              fill={idx % 3 === 0 ? '#F8F9FA' : '#ADB5BD'}
            />
          );
        })}
      </motion.svg>
    </div>
  );
}

export function HomePageClient({
  latestProducts,
  featuredProducts,
  greatDealsProducts,
  categories,
}: HomePageClientProps) {
  const { t } = useLanguage();

  const featureCards = [
    {
      title: t.quickCards.buy,
      sub: t.quickCards.buySub,
      href: '/products',
      Icon: ShoppingCart,
    },
    {
      title: t.quickCards.sell,
      sub: t.quickCards.sellSub,
      href: '/sell',
      Icon: Tag,
    },
    {
      title: t.quickCards.deals,
      sub: t.quickCards.dealsSub,
      href: '/products?listingType=deal&sort=discount',
      Icon: BadgePercent,
    },
    {
      title: t.quickCards.free,
      sub: t.quickCards.freeSub,
      href: '/sell?listingType=donate',
      Icon: Heart,
    },
  ];

  return (
    <div className="space-y-7">
      {/* Full-Bleed Architectural Carbon-Gunmetal Hero Banner */}
      <div className="relative left-1/2 -ml-[50vw] -mt-3 w-[100vw] max-w-[100vw] overflow-x-clip">
        <section className="hero-canvas relative overflow-visible border-b border-[#495057]/40 py-8 text-[#F8F9FA] sm:py-16">
          <HeroVectorBackdrop />

          <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-6 px-4 sm:gap-8 sm:px-6 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy & CTAs */}
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: 0.08 } },
              }}
              className="space-y-4 sm:space-y-5 lg:col-span-7"
            >
              <motion.h1
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: MOTION_EASE } },
                }}
                className="text-2xl font-extrabold leading-[1.15] tracking-tight text-[#F8F9FA] sm:text-5xl sm:leading-[1.12]"
              >
                {t.hero.title}{' '}
                <span className="text-[#ADB5BD]">{t.hero.titleAccent}</span>
              </motion.h1>

              <motion.p
                variants={{
                  hidden: { opacity: 0, y: 14 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: MOTION_EASE } },
                }}
                className="max-w-xl text-xs leading-relaxed text-[#CED4DA] sm:text-base"
              >
                {t.hero.subtitle}
              </motion.p>

              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 14 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: MOTION_EASE } },
                }}
                className="relative z-30 pt-2"
              >
                <MarketplaceSearchBar variant="hero" />
              </motion.div>

              <motion.div
                variants={{
                  hidden: { opacity: 0 },
                  visible: { opacity: 1, transition: { duration: 0.5, ease: MOTION_EASE } },
                }}
                className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-[#CED4DA]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#ADB5BD]" aria-hidden="true" />
                  {t.hero.trust1}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#ADB5BD]" aria-hidden="true" />
                  {t.hero.trust2}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-3.5 w-3.5 text-[#ADB5BD]" aria-hidden="true" />
                  {t.hero.trust3}
                </span>
              </motion.div>
            </motion.div>

            {/* Right Framed Showcase Visual with subtle ambient motion & silver vector halo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15, ease: MOTION_EASE }}
              className="relative lg:col-span-5"
            >
              <motion.svg
                width="140"
                height="140"
                viewBox="0 0 140 140"
                fill="none"
                aria-hidden="true"
                animate={{ rotate: -360 }}
                transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
                className="pointer-events-none absolute -right-7 -top-7 opacity-30"
              >
                <circle cx="70" cy="70" r="62" stroke="#DEE2E6" strokeWidth="1.2" strokeDasharray="4 7" />
                <circle cx="70" cy="70" r="46" stroke="#ADB5BD" strokeWidth="1" strokeOpacity="0.6" />
              </motion.svg>

              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                className="relative overflow-hidden rounded-xl border border-white/15 bg-white/10 p-2 shadow-2xl backdrop-blur-md"
              >
                <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-[#212529] lg:aspect-[4/3]">
                  <img
                    src="/images/hero-banner.jpg"
                    alt="DeyNey — Buy. Sell. Share. Care."
                    className="h-full w-full object-cover object-right contrast-[1.04] saturate-[0.92]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#141719]/40 via-transparent to-white/10"
                  />
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>
      </div>

      {/* 4 Quick Action Cards — cleanly below the banner, monochrome sculptural hover */}
      <FadeInSection ariaLabelledBy="quick-actions-heading" y={14}>
        <h2 id="quick-actions-heading" className="visually-hidden">
          Quick marketplace actions
        </h2>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          {featureCards.map((card, idx) => {
            const Icon = card.Icon;
            return (
              <motion.div
                key={card.href + card.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.08 + idx * 0.06, ease: MOTION_EASE }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.99 }}
              >
                <Link
                  href={card.href}
                  className="group flex h-full items-center gap-2.5 rounded-lg border border-border bg-surface p-3 shadow-sm transition-all duration-200 hover:border-[#495057] hover:shadow-md sm:gap-3.5 sm:p-4"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-ink-primary transition-colors duration-200 group-hover:border-[#212529] group-hover:bg-[#212529] group-hover:text-[#F8F9FA] sm:h-11 sm:w-11">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold leading-snug text-ink-primary sm:truncate sm:text-sm">
                      {card.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-secondary sm:truncate sm:text-xs">
                      {card.sub}
                    </p>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </FadeInSection>

      {/* Categories Carousel */}
      <FadeInSection>
        <CategoryCarousel categories={categories} />
      </FadeInSection>

      {/* 1. Latest Arrivals */}
      <FadeInSection ariaLabelledBy="latest-heading">
        <div className="mb-4 flex items-center gap-2.5 sm:mb-5 sm:gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-ink-primary shadow-sm sm:h-9 sm:w-9">
            <Clock className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="latest-heading" className="text-lg font-extrabold tracking-tight text-ink-primary sm:text-xl">
              {t.home.latestArrivals}
            </h2>
            <p className="text-[11px] text-ink-secondary sm:text-xs">{t.home.latestArrivalsSub}</p>
          </div>
        </div>

        {latestProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
              {latestProducts.slice(0, 8).map((product, idx) => (
                <ProductCard key={product._id} product={product} index={idx} sourceSection="latest" />
              ))}
            </div>
            <ViewAllButton href="/products?sort=newest" label={t.home.viewAllProducts} />
          </>
        ) : (
          <div className="rounded-lg border border-border bg-surface p-8 text-center text-sm text-ink-secondary">
            {t.home.noListings}
          </div>
        )}
      </FadeInSection>

      {/* 2. Featured Products */}
      {featuredProducts.length > 0 && (
        <FadeInSection ariaLabelledBy="featured-heading">
          <div className="mb-4 flex items-center gap-2.5 sm:mb-5 sm:gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-ink-primary shadow-sm sm:h-9 sm:w-9">
              <Award className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="featured-heading"
                className="text-lg font-extrabold tracking-tight text-ink-primary sm:text-xl"
              >
                {t.home.featured}
              </h2>
              <p className="text-[11px] text-ink-secondary sm:text-xs">{t.home.featuredSub}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {featuredProducts.slice(0, 8).map((product, idx) => (
              <ProductCard key={product._id} product={product} index={idx} sourceSection="featured" />
            ))}
          </div>
          <ViewAllButton href="/products" label={t.home.viewAllProducts} />
        </FadeInSection>
      )}

      {/* 3. Great Deals (Most Discounted Products) */}
      {greatDealsProducts.length > 0 && (
        <FadeInSection ariaLabelledBy="deals-heading">
          <div className="mb-4 flex items-center gap-2.5 sm:mb-5 sm:gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-ink-primary shadow-sm sm:h-9 sm:w-9">
              <BadgePercent className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="deals-heading" className="text-lg font-extrabold tracking-tight text-ink-primary sm:text-xl">
                {t.home.greatDeals}
              </h2>
              <p className="text-[11px] text-ink-secondary sm:text-xs">{t.home.greatDealsSub}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {greatDealsProducts.slice(0, 8).map((product, idx) => (
              <ProductCard
                key={product._id}
                product={product}
                index={idx}
                sourceSection="great_deals"
              />
            ))}
          </div>
          <ViewAllButton
            href="/products?listingType=deal&sort=discount"
            label={t.home.viewAllProducts}
          />
        </FadeInSection>
      )}

      {/* Sell Across 64 Districts Banner — Architectural Carbon-Gunmetal */}
      <FadeInSection className="hero-canvas relative overflow-hidden rounded-xl border border-[#495057]/50 px-5 py-6 text-[#F8F9FA] shadow-md sm:px-10 sm:py-8">
        <div className="relative z-10 flex flex-col items-center justify-between gap-5 md:flex-row md:gap-8">
          <div className="space-y-2.5 text-center md:space-y-3 md:text-left">
            <h2 className="text-lg font-extrabold tracking-tight sm:text-2xl">
              {t.home.districtBannerTitle}
            </h2>
            <p className="max-w-lg text-xs leading-relaxed text-[#CED4DA] sm:text-sm">
              {t.home.districtBannerSub}
            </p>
            <div className="hidden pt-1 md:block">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="inline-block">
                <Link
                  href="/sell"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-[#F8F9FA] px-5 text-xs font-bold text-[#212529] shadow transition-colors hover:bg-[#DEE2E6]"
                >
                  {t.home.districtBannerCta}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </motion.div>
            </div>
          </div>

          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="shrink-0"
          >
            <div className="rounded-lg border border-[#ADB5BD]/50 bg-gradient-to-br from-[#F8F9FA] via-[#E9ECEF] to-[#DEE2E6] p-3 shadow-xl sm:p-4">
              <img
                src="/images/bangladesh-map.png"
                alt="Map of Bangladesh"
                className="h-28 w-auto object-contain drop-shadow-[0_6px_12px_rgba(33,37,41,0.28)] sm:h-36"
              />
            </div>
          </motion.div>

          <div className="md:hidden">
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="inline-block">
              <Link
                href="/sell"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-[#F8F9FA] px-5 text-xs font-bold text-[#212529] shadow transition-colors hover:bg-[#DEE2E6]"
              >
                {t.home.districtBannerCta}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.div>
          </div>
        </div>
      </FadeInSection>

      {/* 4. Recently Viewed (Client-side session history) */}
      <HomeClientSections />
    </div>
  );
}
