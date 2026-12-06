'use client';

import { ShieldCheck } from 'lucide-react';
import { useMarketplaceUi } from '@/components/Providers';

export default function PrivacyPage() {
  const { openPrivacy } = useMarketplaceUi();

  return (
    <div className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-primary">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">Privacy &amp; Anonymous Discovery Notice</h1>
          <p className="text-xs text-ink-secondary">BongoHaat Bangladeshi Multivendor Marketplace</p>
        </div>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
        <p>
          Customers never need to create an account to browse, search, view products, submit
          inquiries, or start a live chat with vendors on BongoHaat.
        </p>
        <p>
          To power relevant product recommendations (such as &ldquo;Picked for you&rdquo; and
          &ldquo;Recently Viewed&rdquo;), BongoHaat uses a cryptographically signed, opaque
          first-party HTTP-only cookie (`bh_vid`) containing a random identifier. We do not use
          browser fingerprinting, we redact email addresses and phone numbers from search analytics,
          and we never sell visitor behavioral data.
        </p>
        <p>
          You can disable personalized tracking or erase your anonymous browsing preferences at any
          time.
        </p>
      </div>

      <button
        type="button"
        onClick={openPrivacy}
        className="rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-secondary"
      >
        Open Personalization Controls
      </button>
    </div>
  );
}
