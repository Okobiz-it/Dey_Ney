'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Banknote,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '../MotionPrimitives';

export const BKASH_MERCHANT_NUMBER = '01917692900';

export type CheckoutPaymentMethod = 'cod' | 'bkash';

export interface BkashPaymentDetails {
  senderNumber: string;
  amount: string;
  transactionId: string;
  screenshotUrl: string;
}

function formatMoney(value: number, lang: 'bn' | 'en' = 'en'): string {
  const clean = Math.max(0, Number.isFinite(value) ? value : 0);
  return `৳${new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-BD', {
    minimumFractionDigits: clean % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(clean)}`;
}

export function CheckoutPaymentSection({
  paymentMethod,
  setPaymentMethod,
  bkashDetails,
  setBkashDetails,
  payableTotal,
}: {
  paymentMethod: CheckoutPaymentMethod;
  setPaymentMethod: (v: CheckoutPaymentMethod) => void;
  bkashDetails: BkashPaymentDetails;
  setBkashDetails: React.Dispatch<React.SetStateAction<BkashPaymentDetails>>;
  payableTotal?: number;
}) {
  const { lang, t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [uploadingShot, setUploadingShot] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(BKASH_MERCHANT_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures on insecure contexts
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadError(
        lang === 'bn'
          ? 'শুধু JPEG, PNG অথবা WebP ছবি আপলোড করুন।'
          : 'Only JPEG, PNG, or WebP images are allowed.'
      );
      return;
    }
    setUploadingShot(true);
    try {
      const fd = new FormData();
      fd.append('images', file);
      const res = await apiFetch<{ key: string; url: string; variants?: { thumb?: string } }[]>(
        '/uploads/public-images',
        { method: 'POST', body: fd }
      );
      const uploaded = Array.isArray(res.data) ? res.data[0] : null;
      if (uploaded?.url) {
        setBkashDetails((prev) => ({ ...prev, screenshotUrl: uploaded.url }));
      }
    } catch (err) {
      setUploadError(
        (err as Error).message ||
          (lang === 'bn' ? 'স্ক্রিনশট আপলোড ব্যর্থ হয়েছে।' : 'Failed to upload screenshot.')
      );
    } finally {
      setUploadingShot(false);
    }
  };

  return (
    <section className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-6">
      <h2 className="border-b border-border pb-3 text-sm font-extrabold text-ink-primary sm:pb-3.5 sm:text-base">
        {t.checkout.paymentTitle}
      </h2>

      <div className="mt-4 space-y-2.5">
        <button
          type="button"
          onClick={() => setPaymentMethod('cod')}
          className={`flex w-full items-start gap-3 rounded-md border p-3.5 text-left transition-all ${
            paymentMethod === 'cod'
              ? 'border-brand-primary bg-surface-warm ring-1 ring-brand-primary'
              : 'border-border bg-input/90 hover:border-[#989a9e]'
          }`}
        >
          <span
            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
              paymentMethod === 'cod'
                ? 'border-4 border-brand-primary bg-surface'
                : 'border border-[#989a9e] bg-surface'
            }`}
          />
          <Banknote
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              paymentMethod === 'cod' ? 'text-brand-primary' : 'text-ink-secondary'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-ink-primary">{t.checkout.codTitle}</p>
            <p className="mt-0.5 text-[11px] text-ink-secondary">{t.checkout.codSub}</p>
          </div>
        </button>

        <div
          className={`overflow-hidden rounded-md border transition-all ${
            paymentMethod === 'bkash'
              ? 'border-[#e2136e] bg-surface ring-1 ring-[#e2136e]'
              : 'border-border bg-input/90 hover:border-[#989a9e]'
          }`}
        >
          <button
            type="button"
            onClick={() => setPaymentMethod('bkash')}
            className="flex w-full items-start gap-3 p-3.5 text-left"
          >
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                paymentMethod === 'bkash'
                  ? 'border-4 border-[#e2136e] bg-surface'
                  : 'border border-[#989a9e] bg-surface'
              }`}
            />
            <Smartphone
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                paymentMethod === 'bkash' ? 'text-[#e2136e]' : 'text-ink-secondary'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-ink-primary">
                {lang === 'bn' ? 'মোবাইল ব্যাংকিং (বিকাশ)' : 'Mobile Banking (bKash)'}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-secondary">
                {lang === 'bn'
                  ? 'বিকাশে সেন্ড মানি করে নিচের তথ্য ও ট্রানজেকশন আইডি দিন'
                  : 'Send money via bKash and submit your payment details & TrxID'}
              </p>
            </div>
            <span className="shrink-0 rounded bg-[#e2136e]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#e2136e]">
              bKash
            </span>
          </button>

          <AnimatePresence initial={false}>
            {paymentMethod === 'bkash' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: MOTION_EASE }}
                className="overflow-hidden"
              >
                <div className="space-y-4 border-t border-[#e2136e]/20 bg-[#fdf2f7] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#e2136e]/30 bg-white px-3.5 py-3">
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-semibold text-ink-secondary">
                        {lang === 'bn'
                          ? 'নিচের বিকাশ নম্বরে টাকা পাঠান (Send Money):'
                          : 'Send money to this bKash number:'}
                      </p>
                      <p className="font-mono text-base font-extrabold tracking-wider text-[#e2136e]">
                        {BKASH_MERCHANT_NUMBER}
                      </p>
                      {typeof payableTotal === 'number' && payableTotal > 0 && (
                        <p className="text-[11px] font-medium text-ink-secondary">
                          {lang === 'bn' ? 'মোট পরিশোধযোগ্য:' : 'Payable amount:'}{' '}
                          <span className="font-extrabold text-ink-primary">
                            {formatMoney(payableTotal, lang)}
                          </span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyNumber()}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#e2136e]/30 bg-[#fdf2f7] px-3 text-xs font-bold text-[#e2136e] transition-colors hover:bg-[#e2136e] hover:text-white"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          {lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          {lang === 'bn' ? 'নম্বর কপি' : 'Copy'}
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="bkash-sender-number" className="mb-1 block text-xs font-bold text-ink-primary">
                        {lang === 'bn' ? 'বিকাশ মোবাইল নম্বর *' : 'bKash Mobile Number *'}
                      </label>
                      <input
                        id="bkash-sender-number"
                        type="tel"
                        required
                        placeholder={lang === 'bn' ? '01XXXXXXXXX' : '017XXXXXXXX'}
                        value={bkashDetails.senderNumber}
                        onChange={(e) => setBkashDetails((prev) => ({ ...prev, senderNumber: e.target.value }))}
                        className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm text-ink-primary placeholder:text-[#545659] focus:border-[#e2136e] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="bkash-amount" className="mb-1 block text-xs font-bold text-ink-primary">
                        {lang === 'bn' ? 'টাকার পরিমাণ (৳) *' : 'Amount (৳) *'}
                      </label>
                      <input
                        id="bkash-amount"
                        type="number"
                        required
                        min="1"
                        step="any"
                        placeholder={
                          typeof payableTotal === 'number' && payableTotal > 0
                            ? String(payableTotal)
                            : lang === 'bn' ? 'যেমন: 1200' : 'e.g. 1200'
                        }
                        value={bkashDetails.amount}
                        onChange={(e) => setBkashDetails((prev) => ({ ...prev, amount: e.target.value }))}
                        className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm tabular-nums text-ink-primary placeholder:text-[#545659] focus:border-[#e2136e] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="bkash-trx-id" className="mb-1 block text-xs font-bold text-ink-primary">
                      {lang === 'bn' ? 'ট্রানজেকশন আইডি (TrxID) *' : 'Transaction ID (TrxID) *'}
                    </label>
                    <input
                      id="bkash-trx-id"
                      type="text"
                      required
                      minLength={3}
                      maxLength={80}
                      placeholder={lang === 'bn' ? 'যেমন: BGH7K92M1X' : 'e.g. BGH7K92M1X'}
                      value={bkashDetails.transactionId}
                      onChange={(e) =>
                        setBkashDetails((prev) => ({ ...prev, transactionId: e.target.value.toUpperCase() }))
                      }
                      className="w-full rounded-md border border-border bg-white px-3 py-2 font-mono text-sm uppercase text-ink-primary placeholder:font-sans placeholder:normal-case placeholder:text-[#545659] focus:border-[#e2136e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-bold text-ink-primary">
                      {lang === 'bn'
                        ? 'পেমেন্ট স্ক্রিনশট / সংযুক্তি (ঐচ্ছিক, সর্বোচ্চ ১টি)'
                        : 'Payment Screenshot / Attachment (Optional, max 1)'}
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleScreenshotUpload(e)}
                      className="hidden"
                    />
                    {bkashDetails.screenshotUrl ? (
                      <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-white p-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={resolveAssetUrl(bkashDetails.screenshotUrl)}
                            alt="bKash payment screenshot"
                            className="h-14 w-14 shrink-0 rounded border border-border object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-ink-primary">
                              {lang === 'bn' ? 'স্ক্রিনশট সংযুক্ত করা হয়েছে' : 'Screenshot attached'}
                            </p>
                            <a
                              href={resolveAssetUrl(bkashDetails.screenshotUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-semibold text-[#e2136e] underline"
                            >
                              {lang === 'bn' ? 'বড় করে দেখুন' : 'View full image'}
                            </a>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setBkashDetails((prev) => ({ ...prev, screenshotUrl: '' }))}
                          aria-label={lang === 'bn' ? 'স্ক্রিনশট সরান' : 'Remove screenshot'}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={uploadingShot}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-[#e2136e]/40 bg-white px-4 py-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-[#e2136e] hover:text-[#e2136e] disabled:opacity-60"
                      >
                        {uploadingShot ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            {lang === 'bn' ? 'আপলোড হচ্ছে...' : 'Uploading...'}
                          </>
                        ) : (
                          <>
                            <ImagePlus className="h-4 w-4" aria-hidden="true" />
                            {lang === 'bn'
                              ? 'স্ক্রিনশট আপলোড করুন (JPEG, PNG, WebP)'
                              : 'Upload screenshot (JPEG, PNG, WebP)'}
                          </>
                        )}
                      </button>
                    )}
                    {uploadError && (
                      <p className="mt-1.5 text-[11px] font-semibold text-rose-700">{uploadError}</p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
