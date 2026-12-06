import Link from 'next/link';
import { ArrowRight, ArrowUpRight, BadgePercent, Heart, ShoppingCart, Tag } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';
import { CategoryItem, ProductItem, PromotionItem } from '@/types/marketplace';
import { ProductCard } from '@/components/ProductCard';
import { HomeClientSections } from '@/components/HomeClientSections';
import { CategoryCarousel } from '@/components/CategoryCarousel';

export const dynamic = 'force-dynamic';

interface HomepageData {
  featuredProducts: ProductItem[];
  latestProducts: ProductItem[];
  popularProducts: ProductItem[];
  categories: CategoryItem[];
  promotions: PromotionItem[];
}

async function getHomepageData(): Promise<HomepageData | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/products/homepage`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data as HomepageData;
  } catch {
    return null;
  }
}

const FEATURE_CARDS = [
  {
    title: 'Buy Products',
    href: '/products',
    bgClass: 'bg-[#E2EEFD] border-[#C9DDF8]',
    iconColor: 'text-[#1D6AC9]',
    Icon: ShoppingCart,
  },
  {
    title: 'Sell Products',
    href: '/sell',
    bgClass: 'bg-[#DDF6E7] border-[#BEEBD1]',
    iconColor: 'text-[#137A50]',
    Icon: Tag,
  },
  {
    title: 'Get Great Deals',
    href: '/products?listingType=deal',
    bgClass: 'bg-[#FCEAD6] border-[#F6D5B0]',
    iconColor: 'text-[#EA7D17]',
    Icon: BadgePercent,
  },
  {
    title: 'Give for Free',
    href: '/products?listingType=donate',
    bgClass: 'bg-[#EDE3FC] border-[#DAC6F8]',
    iconColor: 'text-[#7D3CCF]',
    Icon: Heart,
  },
];

export default async function HomePage() {
  const data = await getHomepageData();

  return (
    <div className="space-y-10">
      {/* Full-bleed Hero Banner matching laptop mockup */}
      <section className="relative left-1/2 -ml-[50vw] -mt-5 w-screen overflow-hidden border-b border-border bg-[#FAF8F2]">
        <div className="relative min-h-[290px] sm:min-h-[360px] lg:min-h-[420px]">
          <img
            src="/images/hero-banner.jpg"
            alt="DeyNey — Buy. Sell. Share. Care."
            className="absolute inset-0 h-full w-full object-cover object-right contrast-[1.03] saturate-[1.06]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#FAF8F2]/75 via-[#FAF8F2]/35 to-transparent sm:bg-none"
          />
          <div className="relative z-10 mx-auto flex h-full min-h-[290px] max-w-7xl flex-col justify-center px-4 py-10 sm:min-h-[360px] sm:px-6 lg:min-h-[420px]">
            <div className="max-w-xl">
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#0D5B42] sm:text-5xl">
                Buy. Sell. Share. Care.
              </h1>
              <p className="mt-3 text-base font-medium text-[#1F2C38] sm:text-xl">
                A marketplace with a heart.
              </p>
              <div className="mt-6">
                <Link
                  href="/products"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded bg-[#0D5B42] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#136F52]"
                >
                  Explore Now
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Quick Action Cards under banner */}
      <section aria-label="Quick marketplace actions" className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {FEATURE_CARDS.map((card) => {
          const Icon = card.Icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className={`group flex flex-col items-center justify-center gap-2.5 rounded border px-4 py-5 text-center transition-transform hover:-translate-y-0.5 hover:shadow-sm ${card.bgClass}`}
            >
              <Icon className={`h-8 w-8 transition-transform group-hover:scale-110 ${card.iconColor}`} aria-hidden="true" />
              <span className="text-sm font-bold text-ink-primary">{card.title}</span>
            </Link>
          );
        })}
      </section>

      {/* Categories Carousel */}
      <CategoryCarousel categories={data?.categories || []} />

      {/* Personalized / Trending & Recently Viewed */}
      <HomeClientSections />

      {/* Featured Products */}
      {data?.featuredProducts && data.featuredProducts.length > 0 && (
        <section aria-labelledby="featured-heading">
          <div className="mb-5 flex items-center justify-between">
            <h2 id="featured-heading" className="text-xl font-bold text-ink-primary">
              Featured
            </h2>
            <Link href="/products" className="text-xs font-semibold text-brand-primary hover:underline">
              View all products
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.featuredProducts.slice(0, 8).map((product, idx) => (
              <ProductCard key={product._id} product={product} index={idx} sourceSection="featured" />
            ))}
          </div>
        </section>
      )}

      {/* Sell Across 64 Districts on DeyNey */}
      <section className="hero-canvas overflow-hidden rounded px-6 py-7 text-white shadow sm:px-10">
        <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
          <div className="space-y-3">
            <h2 className="text-xl font-bold sm:text-2xl">
              Sell Across 64 Districts on DeyNey
            </h2>
            <p className="max-w-lg text-xs text-emerald-100 sm:text-sm">
              Post your listing without creating an account. Admin-reviewed listings stay active for 2 months.
            </p>
            <div className="pt-1">
              <Link
                href="/sell"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-surface px-4 text-xs font-bold text-brand-primary shadow transition-transform hover:scale-[1.02]"
              >
                Sell a Product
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
            Latest Arrivals
          </h2>
          <Link href="/products?sort=newest" className="text-xs font-semibold text-brand-primary hover:underline">
            View all products
          </Link>
        </div>

        {data?.latestProducts?.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.latestProducts.slice(0, 8).map((product, idx) => (
              <ProductCard key={product._id} product={product} index={idx} sourceSection="latest" />
            ))}
          </div>
        ) : (
          <div className="rounded border border-border bg-surface p-8 text-center text-sm text-ink-secondary">
            No listings published yet.
          </div>
        )}
      </section>
    </div>
  );
}
