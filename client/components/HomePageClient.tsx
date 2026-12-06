'use client';

import Link from 'next/link';
import { ArrowRight, ArrowUpRight, BadgePercent, Heart, ShoppingCart, Tag } from 'lucide-react';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { useLanguage } from '@/lib/i18n';
import { ProductCard } from '@/components/ProductCard';
import { HomeClientSections } from '@/components/HomeClientSections';
import { CategoryCarousel } from '@/components/CategoryCarousel';

interface HomePageClientProps {
  featuredProducts: ProductItem[];
  latestProducts: ProductItem[];
  categories: CategoryItem[];
}

export function HomePageClient({
  featuredProducts,
  latestProducts,
  categories,
}: HomePageClientProps) {
  const { t } = useLanguage();

  const featureCards = [
    {
      title: t.quickCards.buy,
      sub: t.quickCards.buySub,
      href: '/products',
      cardClass: 'bg-[#E6F0FF] border-[#C8DDFB] hover:border-[#1D6AC9]/50',
      iconWrap: 'bg-[#D0E3FE] text-[#155EBD]',
      Icon: ShoppingCart,
    },
    {
      title: t.quickCards.sell,
      sub: t.quickCards.sellSub,
      href: '/sell',
      cardClass: 'bg-[#E1F7EB] border-[#BCEAD0] hover:border-[#137A50]/50',
      iconWrap: 'bg-[#C6F0D9] text-[#0F6B45]',
      Icon: Tag,
    },
    {
      title: t.quickCards.deals,
      sub: t.quickCards.dealsSub,
      href: '/products?listingType=deal',
      cardClass: 'bg-[#FFEDD9] border-[#F8D3AA] hover:border-[#E07410]/50',
      iconWrap: 'bg-[#FDE0BC] text-[#D86A08]',
      Icon: BadgePercent,
    },
    {
      title: t.quickCards.free,
      sub: t.quickCards.freeSub,
      href: '/products?listingType=donate',
      cardClass: 'bg-[#EFE6FD] border-[#DAC6F9] hover:border-[#7D3CCF]/50',
      iconWrap: 'bg-[#E2D0FA] text-[#6D2EC0]',
      Icon: Heart,
    },
  ];

  return (
    <div className="space-y-9">
      {/* Unified Full-Bleed Hero + 4 Quick Cards Strip */}
      <div className="relative left-1/2 -ml-[50vw] -mt-5 w-[100vw] max-w-[100vw] overflow-x-clip border-b border-border bg-surface shadow-sm">
        {/* Hero Banner */}
        <section className="relative overflow-hidden bg-[#FAF8F2]">
          <div className="relative min-h-[260px] sm:min-h-[310px] lg:min-h-[350px]">
            <img
              src="/images/hero-banner.jpg"
              alt="DeyNey — Buy. Sell. Share. Care."
              className="absolute inset-0 h-full w-full object-cover object-right contrast-[1.03] saturate-[1.06]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#FAF8F2]/85 via-[#FAF8F2]/45 to-transparent sm:bg-none"
            />
            <div className="relative z-10 mx-auto flex h-full min-h-[260px] max-w-7xl flex-col justify-center px-4 py-8 sm:min-h-[310px] sm:px-6 lg:min-h-[350px]">
              <div className="max-w-lg">
                <h1 className="text-2xl font-extrabold leading-[1.16] tracking-tight text-[#0D5B42] sm:text-4xl lg:text-[42px]">
                  {t.hero.title}
                </h1>
                <p className="mt-2.5 text-sm font-medium text-[#2A3540] sm:text-lg">
                  {t.hero.subtitle}
                </p>
                <div className="mt-5">
                  <Link
                    href="/products"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded bg-[#0D5B42] px-6 text-sm font-bold text-white shadow-md transition-all hover:bg-[#136F52] hover:shadow-lg"
                  >
                    {t.hero.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Quick Action Cards integrated cleanly below hero */}
        <section aria-label="Quick marketplace actions" className="border-t border-border bg-surface py-5">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-3.5 px-4 sm:grid-cols-4">
            {featureCards.map((card) => {
              const Icon = card.Icon;
              return (
                <Link
                  key={card.href + card.title}
                  href={card.href}
                  className={`group flex flex-col items-center justify-center rounded border px-3.5 py-4 text-center transition-all hover:-translate-y-0.5 hover:shadow-md ${card.cardClass}`}
                >
                  <span
                    className={`mb-2.5 flex h-11 w-11 items-center justify-center rounded transition-transform group-hover:scale-110 ${card.iconWrap}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-bold text-ink-primary">{card.title}</span>
                  <span className="mt-0.5 text-[11px] font-medium text-ink-secondary">
                    {card.sub}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Categories Carousel */}
      <CategoryCarousel categories={categories} />

      {/* Personalized / Trending & Recently Viewed */}
      <HomeClientSections />

      {/* Featured Products */}
      {featuredProducts.length > 0 && (
        <section aria-labelledby="featured-heading">
          <div className="mb-5 flex items-center justify-between">
            <h2 id="featured-heading" className="text-xl font-bold text-ink-primary">
              {t.home.featured}
            </h2>
            <Link href="/products" className="text-xs font-semibold text-brand-primary hover:underline">
              {t.home.viewAllProducts}
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.slice(0, 8).map((product, idx) => (
              <ProductCard key={product._id} product={product} index={idx} sourceSection="featured" />
            ))}
          </div>
        </section>
      )}

      {/* Sell Across 64 Districts on DeyNey */}
      <section className="hero-canvas overflow-hidden rounded px-6 py-7 text-white shadow sm:px-10">
        <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
          <div className="space-y-3">
            <h2 className="text-xl font-bold sm:text-2xl">{t.home.districtBannerTitle}</h2>
            <p className="max-w-lg text-xs text-emerald-100 sm:text-sm">
              {t.home.districtBannerSub}
            </p>
            <div className="pt-1">
              <Link
                href="/sell"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-surface px-4 text-xs font-bold text-brand-primary shadow transition-transform hover:scale-[1.02]"
              >
                {t.home.districtBannerCta}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="shrink-0">
            <div className="float-slow rounded border-2 border-amber-300/80 bg-gradient-to-br from-[#FFF7E8] via-[#FCE8C5] to-[#F4D092] p-4 shadow-xl">
              <img
                src="/images/bangladesh-map.png"
                alt="Map of Bangladesh"
                className="h-40 w-auto object-contain drop-shadow-[0_6px_12px_rgba(19,93,79,0.28)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Latest Products */}
      <section aria-labelledby="latest-heading">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="latest-heading" className="text-xl font-bold text-ink-primary">
            {t.home.latestArrivals}
          </h2>
          <Link href="/products?sort=newest" className="text-xs font-semibold text-brand-primary hover:underline">
            {t.home.viewAllProducts}
          </Link>
        </div>

        {latestProducts.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {latestProducts.slice(0, 8).map((product, idx) => (
              <ProductCard key={product._id} product={product} index={idx} sourceSection="latest" />
            ))}
          </div>
        ) : (
          <div className="rounded border border-border bg-surface p-8 text-center text-sm text-ink-secondary">
            {t.home.noListings}
          </div>
        )}
      </section>
    </div>
  );
}
