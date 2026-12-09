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
    <footer className="relative mt-2 overflow-hidden border-t border-[#495057]/60 bg-gradient-to-br from-[#141719] via-[#212529] to-[#2B3035] text-sm text-[#E9ECEF]">
      {/* Subtle architectural silver-platinum vector curves & ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#CED4DA]/10 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-[#ADB5BD]/10 blur-3xl" />
        <svg
          viewBox="0 0 1440 240"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full opacity-25"
        >
          <path
            d="M-60 210 C 300 110, 620 260, 1020 140 C 1220 80, 1360 110, 1500 50"
            stroke="url(#footerSilverWave)"
            strokeWidth="1.4"
            strokeDasharray="5 8"
          />
          <path
            d="M-40 165 C 340 85, 700 220, 1100 105 C 1280 55, 1400 85, 1520 35"
            stroke="url(#footerSlateWave)"
            strokeWidth="1"
          />
          <defs>
            <linearGradient id="footerSilverWave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8F9FA" stopOpacity="0" />
              <stop offset="50%" stopColor="#F8F9FA" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#ADB5BD" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="footerSlateWave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#CED4DA" stopOpacity="0.12" />
              <stop offset="55%" stopColor="#E9ECEF" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#ADB5BD" stopOpacity="0.1" />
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
          <circle cx="85" cy="85" r="76" stroke="#DEE2E6" strokeWidth="1.2" strokeDasharray="4 7" />
          <circle cx="85" cy="85" r="52" stroke="#ADB5BD" strokeWidth="1" />
        </svg>
      </div>

      {/* Main Footer Content */}
      <div className="relative z-10 mx-auto grid max-w-7xl gap-8 px-4 py-11 sm:grid-cols-2 lg:grid-cols-12">
        {/* Brand Column */}
        <div className="space-y-4 lg:col-span-4">
          <Link href="/" className="inline-block rounded-md bg-[#F8F9FA] px-3 py-1.5 shadow-md">
            <img
              src="/images/deyney-logo.png"
              alt="DeyNey — Buy. Sell. Share. Care."
              className="h-9 w-auto object-contain"
            />
          </Link>
          <p className="max-w-xs text-xs leading-relaxed text-[#ADB5BD]">
            {t.footer.tagline}
          </p>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-[#DEE2E6] backdrop-blur-sm">
            <MapPin className="h-3.5 w-3.5 text-[#ADB5BD]" aria-hidden="true" />
            <span>{t.hero.trust1}</span>
          </div>
        </div>

        {/* Marketplace Links */}
        <div className="lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F8F9FA]">
            {t.footer.marketplace}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-[#CED4DA]">
            <li>
              <Link
                href="/products"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#F8F9FA]"
              >
                <span className="h-1 w-1 rounded-full bg-[#ADB5BD] transition-transform group-hover:scale-150 group-hover:bg-[#F8F9FA]" />
                {t.footer.shopAll}
              </Link>
            </li>
            <li>
              <Link
                href="/products?listingType=deal&sort=discount"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#F8F9FA]"
              >
                <span className="h-1 w-1 rounded-full bg-[#ADB5BD] transition-transform group-hover:scale-150 group-hover:bg-[#F8F9FA]" />
                {t.footer.deals}
              </Link>
            </li>
            <li>
              <Link
                href="/sell?listingType=donate"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#F8F9FA]"
              >
                <span className="h-1 w-1 rounded-full bg-[#ADB5BD] transition-transform group-hover:scale-150 group-hover:bg-[#F8F9FA]" />
                {t.footer.free}
              </Link>
            </li>
          </ul>
        </div>

        {/* Sell & Manage Links */}
        <div className="lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F8F9FA]">
            {t.footer.sellManage}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-[#CED4DA]">
            <li>
              <Link
                href="/sell"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#F8F9FA]"
              >
                <span className="h-1 w-1 rounded-full bg-[#ADB5BD] transition-transform group-hover:scale-150 group-hover:bg-[#F8F9FA]" />
                {t.footer.sellNoAccount}
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#F8F9FA]"
              >
                <span className="h-1 w-1 rounded-full bg-[#ADB5BD] transition-transform group-hover:scale-150 group-hover:bg-[#F8F9FA]" />
                {t.footer.contactUs}
              </Link>
            </li>
            <li>
              <a
                href={`${ADMIN_PORTAL_URL}/admin/login`}
                className="group inline-flex items-center gap-1.5 transition-colors hover:text-[#F8F9FA]"
              >
                <span className="h-1 w-1 rounded-full bg-[#ADB5BD] transition-transform group-hover:scale-150 group-hover:bg-[#F8F9FA]" />
                <span>{t.footer.adminLogin}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#ADB5BD]" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        {/* Privacy Links */}
        <div className="lg:col-span-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F8F9FA]">
            {t.footer.privacy}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-[#CED4DA]">
            <li>
              <button
                type="button"
                onClick={openPrivacy}
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#F8F9FA]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#ADB5BD]" aria-hidden="true" />
                {t.footer.personalization}
              </button>
            </li>
            <li>
              <Link
                href="/privacy"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#F8F9FA]"
              >
                <span className="h-1 w-1 rounded-full bg-[#ADB5BD] transition-transform group-hover:scale-150 group-hover:bg-[#F8F9FA]" />
                {t.footer.privacyNotice}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="relative z-10 border-t border-white/10 bg-[#0E0F11]/90">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-[#ADB5BD] sm:flex-row">
          <p>&copy; {new Date().getFullYear()} DeyNey &middot; Buy. Sell. Share. Care.</p>
          <p className="font-medium text-[#CED4DA]">Bangladesh &middot; BDT (৳)</p>
        </div>
      </div>
    </footer>
  );
}
