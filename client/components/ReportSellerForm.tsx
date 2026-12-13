'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Flag, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { ScrollableSelect } from '@/components/ScrollableSelect';

const REPORT_REASONS = [
  { value: 'Fraud / Scam Attempt', labelBn: 'প্রতারণা বা জালিয়াতির চেষ্টা' },
  { value: 'Fake or Misleading Product', labelBn: 'নকল পণ্য বা বিভ্রান্তিকর তথ্য' },
  { value: 'Wrong Price / Bait Listing', labelBn: 'ভুল দাম বা প্রলুব্ধকর বিজ্ঞাপন' },
  { value: 'Prohibited / Illegal Item', labelBn: 'নিষিদ্ধ বা অবৈধ পণ্য' },
  { value: 'Unresponsive / Abusive Seller', labelBn: 'বিক্রেতার অসহযোগিতা বা অশোভন আচরণ' },
  { value: 'Other', labelBn: 'অন্যান্য কারণ' },
];

export function ReportSellerCard({
  productId,
  productTitle,
  sellerName,
}: {
  productId: string;
  productTitle: string;
  sellerName: string;
}) {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0].value);
  const [details, setDetails] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await apiFetch('/inquiries/report', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          reporterName,
          reporterPhone,
          reporterEmail,
          reportReason,
          details,
          website,
        }),
      });
      setSubmitted(true);
      setOpen(false);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded border border-[#ADB5BD] bg-surface-warm p-4 text-xs text-ink-primary">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
          <div>
            <p className="font-bold">{t.detail.reportSubmittedTitle}</p>
            <p className="mt-1 text-ink-secondary">{t.detail.reportSubmittedBody}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div id="report-seller-section" className="rounded border border-border bg-surface p-5 shadow-sm space-y-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink-primary">
            <Flag className="h-4 w-4 text-danger" aria-hidden="true" />
            {t.detail.reportSellerTitle}
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">{t.detail.reportSellerSub}</p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-danger transition-colors hover:bg-rose-600 hover:text-white"
        >
          <Flag className="h-4 w-4" aria-hidden="true" />
          {t.detail.reportSellerBtn}
        </button>
      </div>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-seller-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-lg border border-border bg-surface p-4 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2
                  id="report-seller-modal-title"
                  className="flex items-center gap-1.5 text-base font-extrabold text-ink-primary"
                >
                  <Flag className="h-4 w-4 text-danger" aria-hidden="true" />
                  {t.detail.reportSellerTitle}
                </h2>
                <p className="mt-0.5 text-xs text-ink-secondary">{t.detail.reportSellerSub}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close report modal"
                className="rounded p-1.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {errorMsg && (
                <div role="alert" className="rounded border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              {/* Honeypot */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              <div className="rounded bg-surface-warm px-3 py-2 text-xs text-ink-secondary">
                {lang === 'bn' ? 'রিপোর্ট করা হচ্ছে:' : 'Reporting:'}{' '}
                <strong className="text-ink-primary">{sellerName}</strong> ({productTitle})
              </div>

              <div>
                <label htmlFor="rep-name" className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'আপনার নাম *' : 'Your Name *'}
                </label>
                <input
                  id="rep-name"
                  type="text"
                  required
                  minLength={2}
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="rep-phone" className="block text-xs font-semibold text-ink-primary">
                    {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number (BD) *'}
                  </label>
                  <input
                    id="rep-phone"
                    type="tel"
                    required
                    placeholder="017XXXXXXXX"
                    value={reporterPhone}
                    onChange={(e) => setReporterPhone(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="rep-email" className="block text-xs font-semibold text-ink-primary">
                    {lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                  </label>
                  <input
                    id="rep-email"
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    className="mt-1 min-h-[38px] w-full rounded border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="rep-reason" className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'রিপোর্টের কারণ *' : 'Report Reason *'}
                </label>
                <ScrollableSelect
                  id="rep-reason"
                  value={reportReason}
                  onValueChange={setReportReason}
                  className="mt-1"
                  buttonClassName="min-h-[38px] bg-background text-xs"
                  options={REPORT_REASONS.map((r) => ({
                    value: r.value,
                    label: lang === 'bn' ? r.labelBn : r.value,
                  }))}
                />
              </div>

              <div>
                <label htmlFor="rep-details" className="block text-xs font-semibold text-ink-primary">
                  {lang === 'bn' ? 'বিস্তারিত বিবরণ *' : 'Details of the Issue *'}
                </label>
                <textarea
                  id="rep-details"
                  required
                  minLength={10}
                  rows={3}
                  placeholder={
                    lang === 'bn'
                      ? 'কী সমস্যা হয়েছে তা বিস্তারিত লিখুন...'
                      : 'Explain the issue with this seller or listing (min 10 characters)...'
                  }
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background p-2.5 text-xs focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] rounded border border-border px-4 text-xs font-semibold text-ink-secondary hover:bg-surface-warm"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] flex-1 rounded bg-danger px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {submitting
                    ? lang === 'bn'
                      ? 'পাঠানো হচ্ছে...'
                      : 'Submitting...'
                    : t.detail.submitReportBtn}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
