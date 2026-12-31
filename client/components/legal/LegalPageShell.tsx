'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { prepareRichHtmlForDisplay } from '@/lib/sanitizeHtml';
import { MOTION_EASE } from '@/components/MotionPrimitives';

interface LegalPageShellProps {
  activeTab: 'privacy' | 'terms';
  eyebrow?: string;
  title: string;
  updated: string;
  intro: string;
  content: string;
  primaryAction?: React.ReactNode;
}

export function LegalPageShell({
  activeTab,
  title,
  updated,
  intro,
  content,
  primaryAction,
}: LegalPageShellProps) {
  const { lang } = useLanguage();
  const html = useMemo(() => prepareRichHtmlForDisplay(content || ''), [content]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: MOTION_EASE }}
      className="w-full space-y-4 pb-10"
    >
      {/* Slim, Sleek Enterprise Legal Header */}
      <header className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
        <div className="hero-canvas relative px-4 py-4 text-[#fafafa] sm:px-7 sm:py-5">
          <div className="relative z-10 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#d5d6d7]"
              >
                <Link href="/" className="transition-colors hover:text-[#fafafa]">
                  {lang === 'bn' ? 'হোম' : 'Home'}
                </Link>
                <ChevronRight className="h-3 w-3 opacity-60" aria-hidden="true" />
                <span>{lang === 'bn' ? 'আইনি ও নীতিমালা' : 'Legal Center'}</span>
                <ChevronRight className="h-3 w-3 opacity-60" aria-hidden="true" />
                <span className="font-semibold text-[#fafafa]">
                  {activeTab === 'privacy'
                    ? lang === 'bn'
                      ? 'প্রাইভেসি পলিসি'
                      : 'Privacy Policy'
                    : lang === 'bn'
                    ? 'শর্তাবলী'
                    : 'Terms & Conditions'}
                </span>
              </nav>

              <span className="text-[11px] font-medium text-[#d5d6d7]/90">{updated}</span>
            </div>

            <h1 className="text-xl font-extrabold tracking-tight text-[#fafafa] sm:text-2xl">
              {title}
            </h1>

            {intro && (
              <p className="max-w-4xl text-xs leading-relaxed text-[#e5e5e6] sm:text-[13px]">
                {intro}
              </p>
            )}
          </div>
        </div>
      </header>

      {/* Full-Width Single-Document Sheet */}
      <article className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
        {html.trim() ? (
          <div
            className="rich-content px-5 py-6 text-xs leading-relaxed text-ink-secondary sm:px-8 sm:py-7 sm:text-[15px] sm:leading-[1.75]"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <div className="p-8 text-center text-sm text-ink-secondary">
            {lang === 'bn' ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No content is currently published.'}
          </div>
        )}

        {primaryAction && (
          <div className="flex flex-wrap items-center border-t border-border bg-surface-warm/70 px-5 py-4 sm:px-8">
            {primaryAction}
          </div>
        )}
      </article>
    </motion.div>
  );
}
