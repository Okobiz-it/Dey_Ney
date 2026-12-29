'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, ShoppingCart, Tag, X } from 'lucide-react';
import { useCart } from '@/lib/cartStore';
import { CategoryItem } from '@/types/marketplace';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from './MotionPrimitives';
import { MarketplaceSearchBar } from './MarketplaceSearchBar';

function NavLinksList({
  navLinks,
  orientation,
  onNavigate,
}: {
  navLinks: { href: string; label: string }[];
  orientation: 'desktop' | 'mobile';
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const listingType = searchParams.get('listingType');
  const ownershipType = searchParams.get('ownershipType');

  const isNavActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '/products') {
      return (
        (pathname === '/products' && listingType !== 'deal' && ownershipType !== 'admin') ||
        pathname.startsWith('/products/')
      );
    }
    if (href.startsWith('/products?ownershipType=admin')) {
      return pathname === '/products' && ownershipType === 'admin';
    }
    if (href.startsWith('/products?listingType=deal')) {
      return pathname === '/products' && listingType === 'deal';
    }
    if (href.startsWith('/sell?listingType=donate')) {
      return pathname === '/sell' && listingType === 'donate';
    }
    return pathname === href;
  };

  if (orientation === 'mobile') {
    return (
      <nav aria-label="Mobile navigation" className="space-y-1">
        {navLinks.map((item) => {
          const active = isNavActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={onNavigate}
              className={`block rounded px-3 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-surface-warm font-bold text-brand-primary'
                  : 'text-ink-primary hover:bg-surface-warm'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Primary navigation" className="hidden items-center gap-4 lg:flex xl:gap-6">
      {navLinks.map((item) => {
        const active = isNavActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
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

export function Header({ categories: _categories }: { categories: CategoryItem[] }) {
  const { lang, setLang, t } = useLanguage();
  const { totalCount, hydrated: cartHydrated } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    { href: '/', label: t.nav.home },
    { href: '/products', label: t.nav.shop },
    { href: '/products?ownershipType=admin', label: lang === 'bn' ? 'দেইনেই মার্ট' : 'DeyNey Mart' },
    { href: '/products?listingType=deal&sort=discount', label: t.nav.deals },
    { href: '/sell?listingType=donate', label: t.nav.donate },
    { href: '/contact', label: t.nav.contact },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface shadow-sm">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded bg-brand-primary px-3.5 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Top Navigation & Brand Row */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded border border-border bg-input text-ink-primary transition-colors hover:border-brand-primary sm:min-h-[38px] sm:min-w-[38px] lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link href="/" className="group flex items-center">
            <img
              src="/images/deyney-logo.webp"
              alt="DeyNey — Buy. Sell. Share. Care."
              width={156}
              height={56}
              fetchPriority="high"
              decoding="async"
              className="h-11 w-auto object-contain sm:h-14"
            />
          </Link>
        </div>

        {/* Center Top Nav Links (Desktop) */}
        <Suspense fallback={<div className="hidden lg:block" />}>
          <NavLinksList navLinks={navLinks} orientation="desktop" />
        </Suspense>

        {/* Right Language Switch + Sell CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex shrink-0 items-center rounded border border-border bg-surface-warm p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang('bn')}
              aria-pressed={lang === 'bn'}
              className={`rounded px-2 py-1 text-[11px] font-bold transition-colors sm:px-2.5 sm:py-1.5 sm:text-xs ${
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
              className={`rounded px-2 py-1 text-[11px] font-bold transition-colors sm:px-2.5 sm:py-1.5 sm:text-xs ${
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

          <Link
            href="/cart"
            aria-label={lang === 'bn' ? 'কার্ট' : 'Cart'}
            className="relative inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded border border-border bg-input px-2.5 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm sm:min-h-[38px] sm:px-3"
          >
            <ShoppingCart className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'কার্ট' : 'Cart'}</span>
            {cartHydrated && totalCount > 0 && (
              <span className="inline-flex min-w-[18px] items-center justify-center rounded bg-brand-primary px-1 py-0.5 text-[10px] font-extrabold leading-none text-white tabular-nums">
                {totalCount > 99 ? '99+' : lang === 'bn' ? new Intl.NumberFormat('bn-BD').format(totalCount) : totalCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Portaled Mobile Navigation Drawer (smooth slide from left) */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                key="mobile-nav-drawer"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="fixed inset-0 z-[100] flex bg-black/55 backdrop-blur-[2px] lg:hidden"
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
              >
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ duration: 0.28, ease: MOTION_EASE }}
                  className="flex h-full w-72 max-w-[82vw] flex-col border-r border-border bg-surface p-4 shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <img
                      src="/images/deyney-logo.webp"
                      alt="DeyNey"
                      width={89}
                      height={32}
                      decoding="async"
                      className="h-8 w-auto object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Close menu"
                      className="rounded p-1.5 text-ink-primary hover:bg-surface-warm"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 border-b border-border pb-3">
                    <MarketplaceSearchBar variant="compact" onAfterNavigate={() => setMobileMenuOpen(false)} />
                  </div>

                  <div className="mt-3 flex-1 overflow-y-auto">
                    <Suspense fallback={null}>
                      <NavLinksList
                        navLinks={navLinks}
                        orientation="mobile"
                        onNavigate={() => setMobileMenuOpen(false)}
                      />
                    </Suspense>
                  </div>

                  <div className="border-t border-border pt-3">
                    <Link
                      href="/sell"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary"
                    >
                      <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.nav.sellProductsBtn}
                    </Link>
                  </div>
                </motion.div>
                <button
                  type="button"
                  aria-label="Close drawer backdrop"
                  className="flex-1"
                  onClick={() => setMobileMenuOpen(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </header>
  );
}
