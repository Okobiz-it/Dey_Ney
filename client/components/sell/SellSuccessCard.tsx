'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Copy, KeyRound } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';

export function SellSuccessCard({
  productCode,
  onReset,
}: {
  productCode: string | null;
  onReset: () => void;
}) {
  const { lang, t } = useLanguage();
  const [copied, setCopied] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: MOTION_EASE }}
      className="mx-auto max-w-2xl rounded border border-border bg-surface p-8 text-center shadow-sm"
    >
      <CheckCircle2 className="mx-auto h-12 w-12 text-brand-primary" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-bold text-ink-primary">{t.sell.successTitle}</h1>
      <p className="mt-2 text-sm text-ink-secondary">{t.sell.successBody}</p>

      {productCode && (
        <div className="mx-auto mt-6 max-w-md rounded-md border border-border bg-input p-4 text-left shadow-sm">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
            <KeyRound className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            {lang === 'bn' ? 'আপনার প্রোডাক্ট আইডি (সংরক্ষণ করুন)' : 'Your Product ID (Save this)'}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 rounded border border-border bg-surface px-3 py-2.5">
            <span className="font-mono text-lg font-extrabold tracking-widest text-ink-primary tabular-nums">
              {productCode}
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(productCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  // ignore clipboard errors
                }
              }}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-border bg-surface-warm px-2.5 text-xs font-bold text-ink-primary hover:border-brand-primary"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
            {lang === 'bn'
              ? 'এই প্রোডাক্ট আইডি এবং আপনার দেওয়া পাসওয়ার্ড ব্যবহার করে যেকোনো সময় পণ্যের অবস্থা দেখতে, সম্পাদনা করতে, আনলিস্ট করতে বা মুছে ফেলতে পারবেন।'
              : 'Keep this Product ID and your password safe. Use them anytime on Manage Product to check status, edit, unlist, or delete your listing.'}
          </p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {productCode && (
          <Link
            href={`/manage-products?productId=${encodeURIComponent(productCode)}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-brand-primary px-5 text-xs font-bold text-white hover:bg-brand-secondary"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'bn' ? 'পণ্য পরিচালনা' : 'Manage Product'}
          </Link>
        )}
        <Link
          href="/products"
          className="inline-flex min-h-[40px] items-center rounded border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
        >
          {t.sell.browseBtn}
        </Link>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[40px] items-center rounded border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
        >
          {t.sell.postAnotherBtn}
        </button>
      </div>
    </motion.div>
  );
}
