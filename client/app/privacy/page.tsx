'use client';

import { ShieldCheck } from 'lucide-react';
import { useMarketplaceUi } from '@/components/Providers';
import { useLanguage } from '@/lib/i18n';

export default function PrivacyPage() {
  const { openPrivacy } = useMarketplaceUi();
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-warm text-ink-primary">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">{t.privacy.pageHeading}</h1>
          <p className="text-xs text-ink-secondary">{t.privacy.pageSubtitle}</p>
        </div>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
        <p>{t.privacy.pageP1}</p>
        <p>{t.privacy.pageP2}</p>
        <p>{t.privacy.pageP3}</p>
      </div>

      <button
        type="button"
        onClick={openPrivacy}
        className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-secondary"
      >
        {t.privacy.openControlsBtn}
      </button>
    </div>
  );
}
