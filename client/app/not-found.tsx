'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, Home, ShoppingBag } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';

export default function ClientNotFoundPage() {
  const { lang } = useLanguage();

  const copy =
    lang === 'bn'
      ? {
          badge: '৪০৪ · পৃষ্ঠাটি পাওয়া যায়নি',
          title: 'দুঃখিত, আপনি যে পাতাটি খুঁজছেন তা পাওয়া যায়নি',
          subtitle:
            'সম্ভবত লিংকটি পরিবর্তিত হয়েছে অথবা এই পাতাটি সরিয়ে নেওয়া হয়েছে। নিচের যেকোনো অপশন থেকে আবার শুরু করতে পারেন।',
          homeBtn: 'হোম পেজে ফিরে যান',
          shopBtn: 'সকল পণ্য দেখুন',
          backBtn: 'পেছনে যান',
        }
      : {
          badge: '404 · Page Not Found',
          title: 'We couldn’t find the page you’re looking for',
          subtitle:
            'The link may be outdated or the listing may have been removed. Head back to the storefront or browse all active products.',
          homeBtn: 'Back to Home',
          shopBtn: 'Browse All Products',
          backBtn: 'Go Back',
        };

  return (
    <div className="flex min-h-[68vh] items-center justify-center py-10">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: MOTION_EASE }}
        className="relative w-full max-w-2xl overflow-hidden rounded-lg border border-border bg-surface p-8 text-center shadow-sm sm:p-12"
      >
        {/* Subtle architectural gray grid backdrop */}
        <div
          aria-hidden="true"
          className="nakshi-grid-bg pointer-events-none absolute inset-0 opacity-60"
        />

        <div className="relative z-10 flex flex-col items-center">
          {/* Monochrome Architectural 404 Vector */}
          <motion.div
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="mb-6"
          >
            <svg
              width="210"
              height="110"
              viewBox="0 0 210 110"
              fill="none"
              aria-hidden="true"
            >
              <ellipse cx="105" cy="98" rx="76" ry="8" fill="#DEE2E6" />
              <rect
                x="35"
                y="14"
                width="140"
                height="74"
                rx="6"
                fill="#E9ECEF"
                stroke="#CED4DA"
                strokeWidth="1.5"
              />
              <circle cx="51" cy="28" r="3" fill="#ADB5BD" />
              <circle cx="61" cy="28" r="3" fill="#CED4DA" />
              <circle cx="71" cy="28" r="3" fill="#CED4DA" />
              <text
                x="105"
                y="67"
                textAnchor="middle"
                fill="#212529"
                fontSize="34"
                fontWeight="800"
                letterSpacing="4"
                fontFamily="system-ui, sans-serif"
              >
                404
              </text>
              <path
                d="M158 10 L176 28 M176 10 L158 28"
                stroke="#6C757D"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </motion.div>

          <span className="inline-flex items-center rounded-full border border-border bg-background px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
            {copy.badge}
          </span>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
            {copy.title}
          </h1>

          <p className="mt-2.5 max-w-md text-xs leading-relaxed text-ink-secondary sm:text-sm">
            {copy.subtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-brand-primary px-5 text-xs font-bold text-[#F8F9FA] shadow-sm transition-colors hover:bg-brand-secondary"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              {copy.homeBtn}
            </Link>

            <Link
              href="/products"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-[#ADB5BD] bg-background px-5 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {copy.shopBtn}
            </Link>

            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-border bg-surface px-4 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.backBtn}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
