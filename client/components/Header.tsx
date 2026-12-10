'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Menu, ShieldCheck, Tag, X } from 'lucide-react';
import { CategoryItem } from '@/types/marketplace';
import { useLanguage } from '@/lib/i18n';
import { useMarketplaceUi } from './Providers';
import { MarketplaceSearchBar } from './MarketplaceSearchBar';

function DesktopNavLinks({
  navLinks,
}: {
  navLinks: { href: string; label: string }[];
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const listingType = searchParams.get('listingType');

  const isNavActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '/products') {
      return (pathname === '/products' && listingType !== 'deal') || pathname.startsWith('/products/');
    }
    if (href.startsWith('/products?listingType=deal')) {
      return pathname === '/products' && listingType === 'deal';
    }
    if (href.startsWith('/sell?listingType=donate')) {
      return pathname === '/sell' && listingType === 'donate';
    }
    return pathname === href;
  };

  return (
    <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
      {navLinks.map((item) => {
        const active = isNavActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`whitespace-nowrap text-sm transition-colors ${
              active
                ? 'font-bold text-brand-primary underline decoration-2 underline-offset-8'
                : 'font-semibold text-ink-secondary hover:text-brand-primary'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Header({ categories }: { categories: CategoryItem[] }) {
  const { openPrivacy } = useMarketplaceUi();
  const { lang, setLang, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: '/', label: t.nav.home },
    { href: '/products', label: t.nav.shop },
    { href: '/products?listingType=deal&sort=discount', label: t.nav.deals },
    { href: '/sell?listingType=donate', label: t.nav.donate },
    { href: '/contact', label: t.nav.contact },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 shadow-sm backdrop-blur-md">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded bg-brand-primary px-3.5 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Top Navigation & Brand Row */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded border border-border bg-background text-ink-primary transition-colors hover:border-brand-primary lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link href="/" className="group flex items-center">
            <img
              src="/images/deyney-logo.png"
              alt="DeyNey — Buy. Sell. Share. Care."
              className="h-11 w-auto object-contain sm:h-12"
            />
          </Link>
        </div>

        {/* Center Top Nav Links (Desktop) */}
        <Suspense fallback={<div className="hidden lg:block" />}>
          <DesktopNavLinks navLinks={navLinks} />
        </Suspense>

        {/* Right Language Switch + Sell CTA */}
        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex shrink-0 items-center rounded border border-border bg-surface-warm p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang('bn')}
              aria-pressed={lang === 'bn'}
              className={`rounded px-2.5 py-1.5 text-xs font-bold transition-colors ${
                lang === 'bn'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`rounded px-2.5 py-1.5 text-xs font-bold transition-colors ${
                lang === 'en'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              EN
            </button>
          </div>

          <Link
            href="/sell"
            className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded bg-brand-primary px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary sm:inline-flex"
          >
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            {t.nav.sellProductsBtn}
          </Link>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col bg-surface p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <img src="/images/deyney-logo.png" alt="DeyNey" className="h-8 w-auto object-contain" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded p-1.5 hover:bg-surface-warm"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 border-b border-border pb-3">
              <MarketplaceSearchBar variant="compact" onAfterNavigate={() => setMobileMenuOpen(false)} />
            </div>

            <div className="mt-4 flex-1 space-y-1.5 overflow-y-auto text-sm">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded px-3 py-2 font-semibold text-ink-primary hover:bg-surface-warm"
                >
                  {item.label}
                </Link>
              ))}

              <p className="px-3 pt-4 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                {t.nav.categories}
              </p>
              {categories.map((cat) => (
                <Link
                  key={cat._id}
                  href={`/products?category=${encodeURIComponent(cat.slug)}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded px-3 py-2 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                >
                  {lang === 'bn' && cat.nameBn ? cat.nameBn : cat.name}
                </Link>
              ))}

              <div className="border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openPrivacy();
                  }}
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs font-medium text-ink-secondary hover:bg-surface-warm"
                >
                  <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  {t.nav.privacySettings}
                </button>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close drawer backdrop"
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}
    </header>
  );
}
