'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import {
  BadgePercent,
  Gift,
  Home,
  LayoutGrid,
  Phone,
  Tag,
} from 'lucide-react';
import { useLanguage } from '@/lib/i18n';

function MobileBottomNavInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const listingType = searchParams.get('listingType');

  const items = [
    {
      key: 'home',
      href: '/',
      label: t.mobileNav.home,
      ariaLabel: t.nav.home,
      Icon: Home,
      isActive: pathname === '/',
    },
    {
      key: 'products',
      href: '/products',
      label: t.mobileNav.shop,
      ariaLabel: t.nav.shop,
      Icon: LayoutGrid,
      isActive:
        (pathname === '/products' && listingType !== 'deal') ||
        pathname.startsWith('/products/') ||
        pathname.startsWith('/categories/'),
    },
    {
      key: 'deals',
      href: '/products?listingType=deal&sort=discount',
      label: t.mobileNav.deals,
      ariaLabel: t.nav.deals,
      Icon: BadgePercent,
      isActive: pathname === '/products' && listingType === 'deal',
    },
    {
      key: 'sell',
      href: '/sell',
      label: t.mobileNav.sell,
      ariaLabel: t.nav.sellProductsBtn,
      Icon: Tag,
      isActive: pathname === '/sell' && listingType !== 'donate',
    },
    {
      key: 'donate',
      href: '/sell?listingType=donate',
      label: t.mobileNav.donate,
      ariaLabel: t.nav.donate,
      Icon: Gift,
      isActive: pathname === '/sell' && listingType === 'donate',
    },
    {
      key: 'contact',
      href: '/contact',
      label: t.mobileNav.contact,
      ariaLabel: t.nav.contact,
      Icon: Phone,
      isActive: pathname === '/contact',
    },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-[#CED4DA] bg-[#F8F9FA]/95 shadow-[0_-8px_24px_-10px_rgba(20,23,25,0.2)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-6 items-stretch px-1">
        {items.map((item) => {
          const Icon = item.Icon;
          return (
            <li key={item.key} className="flex">
              <Link
                href={item.href}
                aria-label={item.ariaLabel}
                aria-current={item.isActive ? 'page' : undefined}
                className={`group relative flex min-h-[54px] w-full min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-center transition-colors ${
                  item.isActive
                    ? 'font-extrabold text-[#212529]'
                    : 'font-semibold text-[#495057] hover:text-[#212529]'
                }`}
              >
                {/* Non-color current-page top bar indicator (WCAG 1.4.1) */}
                {item.isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2.5 top-0 h-[2.5px] rounded-b-full bg-[#212529]"
                  />
                )}

                <span
                  className={`flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
                    item.isActive
                      ? 'bg-[#212529] text-[#F8F9FA] shadow-sm'
                      : 'text-current group-hover:bg-[#E9ECEF]'
                  }`}
                >
                  <Icon
                    className="h-[17px] w-[17px] shrink-0"
                    strokeWidth={item.isActive ? 2.25 : 1.9}
                    aria-hidden="true"
                  />
                </span>

                <span className="w-full truncate text-[9.5px] leading-tight tracking-tight sm:text-[11px]">
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileBottomNav() {
  return (
    <Suspense fallback={null}>
      <MobileBottomNavInner />
    </Suspense>
  );
}
