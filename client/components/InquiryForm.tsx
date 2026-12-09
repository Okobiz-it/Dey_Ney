'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Send } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';

export function InquiryForm({ productId, productTitle }: { productId: string; productTitle: string }) {
  const { lang, t } = useLanguage();
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const inquirySchema = useMemo(
    () =>
      z
        .object({
          customerName: z.string().min(2, t.inquiry.errName).max(120),
          customerPhone: z.string().max(30).optional(),
          customerEmail: z.string().email(t.inquiry.errEmail).optional().or(z.literal('')),
          message: z.string().min(5, t.inquiry.errMsg).max(3000),
          website: z.string().optional(),
        })
        .refine((data) => Boolean(data.customerPhone?.trim() || data.customerEmail?.trim()), {
          message: t.inquiry.errContactRequired,
          path: ['customerPhone'],
        })
        .refine(
          (data) =>
            !data.customerPhone?.trim() ||
            /^(?:\+?88)?01[3-9]\d{8}$/.test(data.customerPhone.replace(/[\s\-()]/g, '')),
          {
            message: t.inquiry.errPhoneInvalid,
            path: ['customerPhone'],
          }
        ),
    [t]
  );

  type InquiryFormValues = z.infer<typeof inquirySchema>;

  const defaultMessage =
    lang === 'bn'
      ? `আসসালামু আলাইকুম, "${productTitle}" পণ্যটি সম্পর্কে জানতে চাচ্ছি। এটি কি এখন পাওয়া যাবে এবং ডেলিভারির ব্যবস্থা কেমন?`
      : `Hello, I am interested in "${productTitle}". Please share availability and delivery details.`;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InquiryFormValues>({
    resolver: zodResolver(inquirySchema),
    mode: 'onBlur',
    defaultValues: {
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      message: defaultMessage,
      website: '',
    },
  });

  const onSubmit = async (values: InquiryFormValues) => {
    setServerError(null);
    try {
      await apiFetch('/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          ...values,
          source: 'product_page',
        }),
      });
      setSubmitted(true);
      reset();
    } catch (err) {
      setServerError((err as Error).message);
    }
  };

  if (submitted) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-[#ADB5BD] bg-surface-warm p-5 text-sm text-ink-primary"
      >
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-5 w-5 text-brand-primary" aria-hidden="true" />
          {t.inquiry.successTitle}
        </div>
        <p className="mt-1.5 text-xs text-ink-secondary">{t.inquiry.successBody}</p>
        <button
          type="button"
          onClick={() => setSubmitted(false)}
          className="mt-3 text-xs font-medium text-brand-primary underline"
        >
          {t.inquiry.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3.5">
      {/* Honeypot anti-spam field hidden from users & assistive tech */}
      <input
        type="text"
        tabIndex={-1}
        aria-hidden="true"
        autoComplete="off"
        className="hidden"
        {...register('website')}
      />

      <div>
        <label htmlFor="inq-name" className="block text-xs font-medium text-ink-primary">
          {t.inquiry.nameLabel} <span aria-hidden="true" className="text-danger">*</span>
        </label>
        <input
          id="inq-name"
          type="text"
          autoComplete="name"
          aria-invalid={errors.customerName ? 'true' : undefined}
          aria-describedby={errors.customerName ? 'inq-name-err' : undefined}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-background px-3 text-sm"
          {...register('customerName')}
        />
        {errors.customerName && (
          <p id="inq-name-err" role="alert" className="mt-1 text-xs text-danger">
            {errors.customerName.message}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="inq-phone" className="block text-xs font-medium text-ink-primary">
            {t.inquiry.phoneLabel}
          </label>
          <input
            id="inq-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="017XXXXXXXX"
            aria-invalid={errors.customerPhone ? 'true' : undefined}
            aria-describedby={errors.customerPhone ? 'inq-phone-err' : undefined}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-background px-3 text-sm"
            {...register('customerPhone')}
          />
          {errors.customerPhone && (
            <p id="inq-phone-err" role="alert" className="mt-1 text-xs text-danger">
              {errors.customerPhone.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="inq-email" className="block text-xs font-medium text-ink-primary">
            {t.inquiry.emailLabel}
          </label>
          <input
            id="inq-email"
            type="email"
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={errors.customerEmail ? 'true' : undefined}
            aria-describedby={errors.customerEmail ? 'inq-email-err' : undefined}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-background px-3 text-sm"
            {...register('customerEmail')}
          />
          {errors.customerEmail && (
            <p id="inq-email-err" role="alert" className="mt-1 text-xs text-danger">
              {errors.customerEmail.message}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="inq-message" className="block text-xs font-medium text-ink-primary">
          {t.inquiry.messageLabel} <span aria-hidden="true" className="text-danger">*</span>
        </label>
        <textarea
          id="inq-message"
          rows={3}
          aria-invalid={errors.message ? 'true' : undefined}
          aria-describedby={errors.message ? 'inq-msg-err' : undefined}
          className="mt-1 w-full rounded-lg border border-border bg-background p-3 text-sm"
          {...register('message')}
        />
        {errors.message && (
          <p id="inq-msg-err" role="alert" className="mt-1 text-xs text-danger">
            {errors.message.message}
          </p>
        )}
      </div>

      {serverError && (
        <div role="alert" className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800">
          {serverError}
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-secondary disabled:opacity-50"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {isSubmitting ? t.inquiry.submittingBtn : t.inquiry.submitBtn}
      </button>
    </form>
  );
}
