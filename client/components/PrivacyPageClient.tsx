'use client';

import Link from 'next/link';
import { Mail } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { LegalPageShell } from '@/components/legal/LegalPageShell';

export interface RemoteLegalPage {
  slug: string;
  en?: {
    eyebrow: string;
    title: string;
    updated: string;
    intro: string;
    content: string;
  };
  bn?: {
    eyebrow: string;
    title: string;
    updated: string;
    intro: string;
    content: string;
  };
}

export default function PrivacyPageClient({
  initialContent,
}: {
  initialContent?: RemoteLegalPage | null;
}) {
  const { lang } = useLanguage();
  const locale = initialContent?.[lang] || initialContent?.en || initialContent?.bn;

  if (!locale) {
    return (
      <div className="rounded-lg border border-border bg-surface p-10 text-center text-sm text-ink-secondary shadow-sm">
        {lang === 'bn'
          ? 'প্রাইভেসি পলিসির তথ্য বর্তমানে অনুপলব্ধ।'
          : 'Privacy Policy content is currently unavailable.'}
      </div>
    );
  }

  return (
    <LegalPageShell
      activeTab="privacy"
      eyebrow={locale.eyebrow}
      title={locale.title}
      updated={locale.updated}
      intro={locale.intro}
      content={locale.content || ''}
      primaryAction={
        <Link
          href="/contact"
          className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary px-4 text-xs font-bold text-[#fafafa] shadow-sm transition-colors hover:bg-brand-secondary sm:w-auto"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          {lang === 'bn'
            ? 'এই নীতিমালা সম্পর্কে প্রশ্ন আছে? যোগাযোগ করুন'
            : 'Questions about these policy? Contact Us'}
        </Link>
      }
    />
  );
}
