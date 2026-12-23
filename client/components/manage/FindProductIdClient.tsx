'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';

interface FoundProductResult {
  productCode: string;
  title: string;
  titleBn?: string;
  slug: string;
  thumbUrl?: string | null;
}

export function FindProductIdClient() {
  const { lang } = useLanguage();
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<FoundProductResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFind = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);
    setCopied(false);

    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMsg(
        lang === 'bn'
          ? 'এটি DeyNey-এর একটি সঠিক পণ্যের লিংক নয়।'
          : 'Not a valid product URL of DeyNey.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<FoundProductResult>('/products/manage/find-id', {
        method: 'POST',
        body: JSON.stringify({ url: trimmed }),
      });
      setResult(res.data);
    } catch {
      setErrorMsg(
        lang === 'bn'
          ? 'এটি DeyNey-এর একটি সঠিক পণ্যের লিংক নয়।'
          : 'Not a valid product URL of DeyNey.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.productCode) return;
    try {
      await navigator.clipboard.writeText(result.productCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: MOTION_EASE }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div>
          <Link
            href="/manage-products"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {lang === 'bn' ? 'পণ্য পরিচালনায় ফিরে যান' : 'Back to Manage Product'}
          </Link>
          <h1 className="flex items-center gap-2 text-lg font-bold text-ink-primary sm:text-2xl">
            <KeyRound className="h-5 w-5 text-brand-primary sm:h-6 sm:w-6" aria-hidden="true" />
            {lang === 'bn'
              ? 'প্রোডাক্ট আইডি হারিয়ে ফেলেছেন? এখানে খুঁজুন।'
              : 'Lost your Product ID? Find here.'}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
            {lang === 'bn'
              ? 'আপনার DeyNey পণ্যের লিংক (URL) নিচে পেস্ট করে সাথে সাথেই প্রোডাক্ট আইডি বের করুন।'
              : 'Paste your DeyNey product link below to instantly retrieve the Product ID for managing your listing.'}
          </p>
        </div>
      </div>

      <div className="rounded border border-border bg-surface p-5 shadow-sm sm:p-8">
        <form onSubmit={handleFind} className="mx-auto max-w-2xl space-y-4">
          <div>
            <label
              htmlFor="find-product-url"
              className="block text-xs font-bold text-ink-primary sm:text-sm"
            >
              {lang === 'bn' ? 'পণ্যের লিংক (URL) *' : 'Product URL *'}
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
                  aria-hidden="true"
                />
                <input
                  id="find-product-url"
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="https://deyney.com/products/your-product-slug"
                  className="min-h-[44px] w-full rounded border border-border bg-input pl-9 pr-3 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded bg-brand-primary px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                {lang === 'bn' ? 'খুঁজুন' : 'Find'}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 rounded border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                aria-label="Close error"
                className="rounded p-0.5 hover:bg-rose-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {result && (
            <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <img
                  src={resolveAssetUrl(result.thumbUrl || undefined)}
                  alt={result.title}
                  className="h-12 w-12 shrink-0 rounded border border-border bg-white object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    {lang === 'bn' ? 'পণ্য পাওয়া গেছে' : 'Product Found'}
                  </p>
                  <p className="truncate text-sm font-bold text-ink-primary">
                    {lang === 'bn' && result.titleBn ? result.titleBn : result.title}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-300 bg-white px-4 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                    {lang === 'bn' ? 'প্রোডাক্ট আইডি' : 'Product ID'}
                  </p>
                  <p className="font-mono text-lg font-extrabold tracking-wide text-ink-primary sm:text-xl">
                    {result.productCode}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-border bg-input px-3.5 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-surface-warm"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        {lang === 'bn' ? 'কপি হয়েছে' : 'Copied!'}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {lang === 'bn' ? 'কপি করুন' : 'Copy'}
                      </>
                    )}
                  </button>

                  <Link
                    href={`/manage-products?productId=${encodeURIComponent(result.productCode)}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-bold text-white transition-colors hover:bg-brand-secondary"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    {lang === 'bn' ? 'পরিচালনা করুন' : 'Manage'}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </motion.div>
  );
}
