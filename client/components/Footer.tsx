'use client';

import Link from 'next/link';
import { ArrowUpRight, MapPin, ShieldCheck } from 'lucide-react';
import { ADMIN_PORTAL_URL } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { useMarketplaceUi } from './Providers';

export function Footer() {
  const { openPrivacy } = useMarketplaceUi();
  const { t } = useLanguage();

  return (
    <footer className="relative mt-2 overflow-hidden border-t-2 border-amber-400/50 bg-gradient-to-br from-[#07261E] via-[#0B392E] to-[#0E4639] text-sm text-emerald-50">
      {/* Subtle architectural vector curves & ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
        <svg
          viewBox="0 0 1440 240"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full opacity-25"
        >
          <path
            d="M-60 210 C 300 110, 620 260, 1020 140 C 1220 80, 1360 110, 1500 50"
            stroke="url(#footerGoldWave)"
            strokeWidth="1.4"
            strokeDasharray="5 8"
          />
          <path
            d="M-40 165 C 340 85, 700 220, 1100 105 C 1280 55, 1400 85, 1520 35"
            stroke="url(#footerMintWave)"
            strokeWidth="1"
          />
          <defs>
            <linearGradient id="footerGoldWave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0" />
              <stop offset="50%" stopColor="#FBBF24" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#34D399" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="footerMintWave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.15" />
              <stop offset="55%" stopColor="#A7F3D0" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.1" />
            </linearGradient>
          </defs>
        </svg>
        <svg
          width="170"
          height="170"
          viewBox="0 0 170 170"
          fill="none"
          className="absolute -bottom-14 -right-10 opacity-20"
        >
          <circle cx="85" cy="85" r="76" stroke="#FBBF24" strokeWidth="1.2" strokeDasharray="4 7" />
          <circle cx="85" cy="85" r="52" stroke="#A7F3D0" strokeWidth="1" />
        </svg>
      </div>

      {/* Main Footer Content */}
      <div className="relative z-10 mx-auto grid max-w-7xl gap-8 px-4 py-11 sm:grid-cols-2 lg:grid-cols-12">
        {/* Brand Column */}
        <div className="space-y-4 lg:col-span-4">
          <Link href="/" className="inline-block rounded-md bg-white px-3 py-1.5 shadow-md">
            <img
              src="/images/deyney-logo.png"
              alt="DeyNey — Buy. Sell. Share. Care."
              className="h-9 w-auto object-contain"
            />
          </Link>
          <p className="max-w-xs text-xs leading-relaxed text-emerald-100/85">
            {t.footer.tagline}
          </p>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-amber-200 backdrop-blur-sm">
            <MapPin className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>{t.hero.trust1}</span>
          </div>
        </div>

        {/* Marketplace Links */}
        <div className="lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            {t.footer.marketplace}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-emerald-100/90">
            <li>
              <Link
                href="/products"
                className="group inline-flex items-center gap-2 transition-colors hover:text-white"
              >
                <span className="h-1 w-1 rounded-full bg-amber-400/70 transition-transform group-hover:scale-150" />
                {t.footer.shopAll}
              </Link>
            </li>
            <li>
              <Link
                href="/products?listingType=deal&sort=discount"
                className="group inline-flex items-center gap-2 transition-colors hover:text-white"
              >
                <span className="h-1 w-1 rounded-full bg-amber-400/70 transition-transform group-hover:scale-150" />
                {t.footer.deals}
              </Link>
            </li>
            <li>
              <Link
                href="/sell?listingType=donate"
                className="group inline-flex items-center gap-2 transition-colors hover:text-white"
              >
                <span className="h-1 w-1 rounded-full bg-amber-400/70 transition-transform group-hover:scale-150" />
                {t.footer.free}
              </Link>
            </li>
          </ul>
        </div>

        {/* Sell & Manage Links */}
        <div className="lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            {t.footer.sellManage}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-emerald-100/90">
            <li>
              <Link
                href="/sell"
                className="group inline-flex items-center gap-2 transition-colors hover:text-white"
              >
                <span className="h-1 w-1 rounded-full bg-amber-400/70 transition-transform group-hover:scale-150" />
                {t.footer.sellNoAccount}
              </Link>
            </li>
            <li>
              <a
                href={`${ADMIN_PORTAL_URL}/admin/login`}
                className="group inline-flex items-center gap-1.5 transition-colors hover:text-white"
              >
                <span className="h-1 w-1 rounded-full bg-amber-400/70 transition-transform group-hover:scale-150" />
                <span>{t.footer.adminLogin}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-amber-300/80" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        {/* Privacy Links */}
        <div className="lg:col-span-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            {t.footer.privacy}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-emerald-100/90">
            <li>
              <button
                type="button"
                onClick={openPrivacy}
                className="inline-flex items-center gap-1.5 transition-colors hover:text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {t.footer.personalization}
              </button>
            </li>
            <li>
              <Link
                href="/privacy"
                className="group inline-flex items-center gap-2 transition-colors hover:text-white"
              >
                <span className="h-1 w-1 rounded-full bg-amber-400/70 transition-transform group-hover:scale-150" />
                {t.footer.privacyNotice}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="relative z-10 border-t border-white/10 bg-[#051C16]/85">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-emerald-200/80 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} DeyNey &middot; Buy. Sell. Share. Care.</p>
          <p className="font-medium text-amber-200/85">Bangladesh &middot; BDT (৳)</p>
        </div>
      </div>
    </footer>
  );
}
