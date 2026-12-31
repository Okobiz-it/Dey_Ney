'use client';

import Link from 'next/link';
import { useLanguage } from '@/lib/i18n';

export function Footer() {
  const { lang, t } = useLanguage();

  return (
    <footer className="relative mt-2 overflow-hidden border-t border-[#545659]/60 bg-gradient-to-br from-[#090a0b] via-[#19191a] to-[#282829] text-sm text-[#f4f4f5]">
      {/* Subtle architectural silver-platinum vector curves & ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#d5d6d7]/10 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-[#989a9e]/10 blur-3xl" />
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
              <stop offset="0%" stopColor="#fafafa" stopOpacity="0" />
              <stop offset="50%" stopColor="#fafafa" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#989a9e" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="footerSlateWave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#d5d6d7" stopOpacity="0.12" />
              <stop offset="55%" stopColor="#f4f4f5" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#989a9e" stopOpacity="0.1" />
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
          <circle cx="85" cy="85" r="76" stroke="#e5e5e6" strokeWidth="1.2" strokeDasharray="4 7" />
          <circle cx="85" cy="85" r="52" stroke="#989a9e" strokeWidth="1" />
        </svg>
      </div>

      {/* Main Footer Content */}
      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-9 sm:grid-cols-3 sm:gap-8 sm:py-11 lg:grid-cols-12">
        {/* Brand Column */}
        <div className="col-span-2 space-y-4 sm:col-span-3 lg:col-span-4">
          <Link href="/" className="inline-block rounded-md bg-[#e5e5e6] px-3 py-1.5 shadow-md">
            <img
              src="/images/deyney-logo.webp"
              alt="DeyNey — Buy. Sell. Share. Care."
              width={101}
              height={36}
              loading="lazy"
              decoding="async"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <p className="max-w-xs text-xs leading-relaxed text-[#989a9e]">
            {t.footer.tagline}
          </p>
        </div>

        {/* Marketplace Links */}
        <div className="col-span-1 lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#fafafa]">
            {t.footer.marketplace}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-[#d5d6d7]">
            <li>
              <Link
                href="/products"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {t.footer.shopAll}
              </Link>
            </li>
            <li>
              <Link
                href="/products?listingType=deal&sort=discount"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {t.footer.deals}
              </Link>
            </li>
            <li>
              <Link
                href="/sell?listingType=donate"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {t.footer.free}
              </Link>
            </li>
          </ul>
        </div>

        {/* Sell & Manage Links */}
        <div className="col-span-1 lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#fafafa]">
            {t.footer.sellManage}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-[#d5d6d7]">
            <li>
              <Link
                href="/sell"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {t.footer.sellNoAccount}
              </Link>
            </li>
            <li>
              <Link
                href="/manage-products"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {lang === 'bn' ? 'পণ্য পরিচালনা' : 'Manage Product'}
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {t.footer.contactUs}
              </Link>
            </li>
          </ul>
        </div>

        {/* Privacy Links */}
        <div className="col-span-2 sm:col-span-1 lg:col-span-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#fafafa]">
            {t.footer.privacy}
          </h2>
          <ul className="mt-3.5 space-y-2.5 text-xs text-[#d5d6d7]">
            <li>
              <Link
                href="/privacy"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {t.footer.privacyNotice}
              </Link>
            </li>
            <li>
              <Link
                href="/terms"
                className="group inline-flex items-center gap-2 transition-colors hover:text-[#fafafa]"
              >
                <span className="h-1 w-1 rounded-full bg-[#989a9e] transition-transform group-hover:scale-150 group-hover:bg-[#fafafa]" />
                {lang === 'bn' ? 'শর্তাবলী' : 'Terms & Conditions'}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Legal Bar (padded above mobile bottom navigation on < lg screens) */}
      <div className="relative z-10 border-t border-white/10 bg-[#090a0b]/90">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] pt-4 text-xs text-[#989a9e] sm:flex-row lg:py-4">
          <p>&copy; {new Date().getFullYear()} DeyNey &middot; Buy. Sell. Share. Care.</p>
          <p className="font-medium text-[#d5d6d7]">
            Developed by{' '}
            <a
              href="https://www.okobiz.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#fafafa] underline underline-offset-2 transition-opacity hover:opacity-80"
            >
              Okobiz
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
