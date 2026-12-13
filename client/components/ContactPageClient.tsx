'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Headphones,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';

export function ContactPageClient() {
  const { t } = useLanguage();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/inquiries/contact', {
        method: 'POST',
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          subject: subject.trim(),
          message: message.trim(),
          website,
        }),
      });
      setSubmitted(true);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError((err as Error).message || 'Could not send message. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: MOTION_EASE }}
      className="space-y-6 pb-8"
    >
      {/* Architectural Carbon Header Card */}
      <section className="hero-canvas relative overflow-hidden rounded-lg border border-[#495057]/40 px-4 py-6 text-[#F8F9FA] shadow-md sm:px-10 sm:py-11">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-[0.1]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(248,249,250,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(248,249,250,0.16) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#CED4DA]/15 blur-3xl" />
        </div>

        <div className="relative z-10 max-w-2xl space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#DEE2E6]">
            <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
            {t.contact.eyebrow}
          </span>
          <h1 className="text-xl font-extrabold tracking-tight text-[#F8F9FA] sm:text-4xl">
            {t.contact.title}
          </h1>
          <p className="text-xs leading-relaxed text-[#CED4DA] sm:text-base">
            {t.contact.subtitle}
          </p>
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Contact Form */}
        <section className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-8 lg:col-span-7">
          {submitted ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface-warm text-brand-primary">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold text-ink-primary">
                {t.contact.successTitle}
              </h2>
              <p className="mt-2 max-w-md text-sm text-ink-secondary">{t.contact.successBody}</p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-md border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-brand-primary hover:text-[#F8F9FA]"
              >
                {t.contact.sendAnother}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="border-b border-border pb-4">
                <h2 className="text-lg font-extrabold text-ink-primary">{t.contact.formTitle}</h2>
                <p className="mt-0.5 text-xs text-ink-secondary">{t.contact.formSubtitle}</p>
              </div>

              {/* Hidden Honeypot */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              {error && (
                <div className="rounded-md border border-danger/40 bg-danger/10 px-4 py-2.5 text-xs font-semibold text-danger">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.contact.nameLabel} *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t.contact.namePlaceholder}
                    className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-phone"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.contact.phoneLabel} *
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={t.contact.phonePlaceholder}
                    className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.contact.emailLabel}
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    maxLength={160}
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder={t.contact.emailPlaceholder}
                    className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="mb-1.5 block text-xs font-bold text-ink-primary"
                  >
                    {t.contact.subjectLabel} *
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t.contact.subjectPlaceholder}
                    className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="mb-1.5 block text-xs font-bold text-ink-primary"
                >
                  {t.contact.messageLabel} *
                </label>
                <textarea
                  id="contact-message"
                  required
                  minLength={10}
                  maxLength={3000}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t.contact.messagePlaceholder}
                  className="w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-brand-primary focus:bg-surface focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary px-6 text-sm font-bold text-[#F8F9FA] shadow-sm transition-colors hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? t.contact.submittingBtn : t.contact.submitBtn}
              </button>
            </form>
          )}
        </section>

        {/* Right Info Sidebar */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-6">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-ink-primary">
              {t.contact.infoHeading}
            </h2>

            <div className="mt-4 space-y-3.5">
              <div className="flex items-start gap-3 rounded-md border border-border bg-surface-warm/70 p-3.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-ink-primary">{t.contact.supportHoursTitle}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">{t.contact.supportHours}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-md border border-border bg-surface-warm/70 p-3.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-ink-primary">{t.contact.coverageTitle}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">{t.contact.coverageValue}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-md border border-border bg-surface-warm/70 p-3.5">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-ink-primary">{t.contact.responseTitle}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">{t.contact.responseValue}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-md border border-border bg-surface-warm/70 p-3.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                <div className="space-y-1.5 text-xs text-ink-secondary">
                  <p className="font-bold text-ink-primary">A S M Zahiruddin</p>
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Nandipara, Dhaka - 1219</span>
                  </p>
                  <a
                    href="tel:01922668811"
                    className="flex items-center gap-1.5 font-semibold text-ink-primary hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>01922668811</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
