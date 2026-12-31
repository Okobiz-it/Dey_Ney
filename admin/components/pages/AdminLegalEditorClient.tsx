'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Loader2, Plus, Save, ShieldCheck, X } from 'lucide-react';
import { PortalShell } from '@/components/PortalShell';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { RichTextEditor } from '@/components/RichTextEditor';
import { portalFetch } from '@/lib/api';
import { stripHtmlToText } from '@/lib/sanitizeHtml';
import type { LegalLocaleContent, LegalPageContent, LegalPageSlug } from '@/lib/legalTypes';

const CLIENT_BASE_URL = (process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000').replace(
  /\/+$/,
  ''
);

function cloneLocale(src: LegalLocaleContent): LegalLocaleContent {
  return {
    eyebrow: src.eyebrow || '',
    title: src.title || '',
    updated: src.updated || '',
    intro: src.intro || '',
    content: src.content || '',
  };
}

export function AdminLegalEditorClient({ slug }: { slug: LegalPageSlug }) {
  const qc = useQueryClient();
  const [activeLang, setActiveLang] = useState<'en' | 'bn'>('en');
  const [draft, setDraft] = useState<LegalPageContent | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const pageQuery = useQuery({
    queryKey: ['admin-legal-page', slug],
    queryFn: () => portalFetch<LegalPageContent>(`/legal/${slug}`).then((r) => r.data),
    retry: false,
  });

  useEffect(() => {
    if (pageQuery.data?.en && pageQuery.data?.bn) {
      setDraft({
        slug,
        en: cloneLocale(pageQuery.data.en),
        bn: cloneLocale(pageQuery.data.bn),
      });
    }
  }, [pageQuery.data, slug]);

  const isPrivacy = slug === 'privacy';
  const pageLabel = isPrivacy ? 'Privacy Policy' : 'Terms & Conditions';
  const liveUrl = `${CLIENT_BASE_URL}/${slug}`;

  const locale = draft?.[activeLang] || null;

  const updateLocaleField = (patch: Partial<LegalLocaleContent>) => {
    setDraft((prev) =>
      prev ? { ...prev, [activeLang]: { ...prev[activeLang], ...patch } } : prev
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setErr(null);
    setMsg(null);

    if (!stripHtmlToText(draft.en.content || '')) {
      setActiveLang('en');
      setErr('English content cannot be empty.');
      return;
    }
    if (!stripHtmlToText(draft.bn.content || '')) {
      setActiveLang('bn');
      setErr('Bangla content cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      await portalFetch(`/legal/${slug}`, {
        method: 'PUT',
        body: JSON.stringify({
          en: {
            eyebrow: draft.en.eyebrow.trim(),
            title: draft.en.title.trim(),
            updated: draft.en.updated.trim(),
            intro: draft.en.intro.trim(),
            content: draft.en.content,
          },
          bn: {
            eyebrow: draft.bn.eyebrow.trim(),
            title: draft.bn.title.trim(),
            updated: draft.bn.updated.trim(),
            intro: draft.bn.intro.trim(),
            content: draft.bn.content,
          },
        }),
      });
      setMsg(`${pageLabel} saved and published live.`);
      void qc.invalidateQueries({ queryKey: ['admin-legal-page', slug] });
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalShell portalKind="admin">
      <form onSubmit={handleSave} className="w-full space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3.5 shadow-sm sm:px-6 sm:py-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-ink-primary">
              {isPrivacy ? (
                <ShieldCheck className="h-5 w-5 text-brand-primary" />
              ) : (
                <FileText className="h-5 w-5 text-brand-primary" />
              )}
              {pageLabel}
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Stored in database. Edit the entire English and Bangla document in one rich text editor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-ink-primary hover:border-brand-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Live
            </a>
            <button
              type="submit"
              disabled={saving || !draft}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>

        {msg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900">
            <span>{msg}</span>
            <button type="button" onClick={() => setMsg(null)} aria-label="Close message">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {err && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
            <span>{err}</span>
            <button type="button" onClick={() => setErr(null)} aria-label="Close error">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {pageQuery.isLoading ? (
          <div className="flex min-h-[280px] items-center justify-center rounded-xl border border-border bg-surface p-10 shadow-sm">
            <LoadingSpinner size="lg" label={`Loading ${pageLabel}...`} />
          </div>
        ) : !draft || !locale ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center shadow-sm">
            <p className="text-sm font-bold text-ink-primary">
              No {pageLabel} document found in the database yet.
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {(pageQuery.error as Error)?.message ||
                'Run the seed script or click below to create the document.'}
            </p>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  slug,
                  en: {
                    eyebrow: 'Legal',
                    title: pageLabel,
                    updated: '',
                    intro: '',
                    content: '<h2>1. Overview</h2><p></p>',
                  },
                  bn: {
                    eyebrow: 'আইনি তথ্য',
                    title: pageLabel,
                    updated: '',
                    intro: '',
                    content: '<h2>১. পরিচিতি</h2><p></p>',
                  },
                })
              }
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Create {pageLabel}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-border bg-surface p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setActiveLang('en')}
                  className={`rounded-md px-4 py-2 text-xs font-bold transition-colors ${
                    activeLang === 'en'
                      ? 'bg-[#0C3B32] text-white shadow-sm'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  English Version
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLang('bn')}
                  className={`rounded-md px-4 py-2 text-xs font-bold transition-colors ${
                    activeLang === 'bn'
                      ? 'bg-[#0C3B32] text-white shadow-sm'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  বাংলা সংস্করণ (Bangla)
                </button>
              </div>
            </div>

            <section className="rounded-xl border border-border bg-surface p-5 shadow-sm">
              <h2 className="mb-4 border-b border-border pb-2.5 text-sm font-bold text-ink-primary">
                Header &amp; Introduction ({activeLang === 'en' ? 'English' : 'বাংলা'})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Badge / Eyebrow *
                  </label>
                  <input
                    type="text"
                    required
                    value={locale.eyebrow}
                    onChange={(e) => updateLocaleField({ eyebrow: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Effective / Last Updated Date *
                  </label>
                  <input
                    type="text"
                    required
                    value={locale.updated}
                    onChange={(e) => updateLocaleField({ updated: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Page Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={locale.title}
                    onChange={(e) => updateLocaleField({ title: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Intro Paragraph
                  </label>
                  <textarea
                    rows={2}
                    value={locale.intro}
                    onChange={(e) => updateLocaleField({ intro: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <h2 className="text-sm font-bold text-ink-primary">
                  Page Content ({activeLang === 'en' ? 'English' : 'বাংলা'}) *
                </h2>
                <span className="text-[11px] font-medium text-ink-secondary">
                  Single document editor — serves the entire {pageLabel} page
                </span>
              </div>
              <RichTextEditor
                key={`${slug}-${activeLang}`}
                id={`legal-editor-${slug}-${activeLang}`}
                value={locale.content}
                onChange={(html) => updateLocaleField({ content: html })}
                placeholder={
                  activeLang === 'bn'
                    ? 'সম্পূর্ণ নীতিমালা বা শর্তাবলী এখানে লিখুন...'
                    : `Write the entire ${pageLabel} content here...`
                }
                minHeightClass="min-h-[460px]"
              />
            </section>
          </>
        )}
      </form>
    </PortalShell>
  );
}
