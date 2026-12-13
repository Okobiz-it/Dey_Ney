'use client';

import { Ban, CheckCircle2, Lock, Mail, Phone, RotateCcw, User } from 'lucide-react';

export function formatInquiryDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function InquiryResolutionSidebar({
  item,
  isReport,
  isResolved,
  customerName,
  note,
  setNote,
  busy,
  feedback,
  onUpdateStatus,
}: {
  item: any;
  isReport: boolean;
  isResolved: boolean;
  customerName: string;
  note: string;
  setNote: (v: string) => void;
  busy: boolean;
  feedback: { kind: 'ok' | 'err'; text: string } | null;
  onUpdateStatus: (status: 'new' | 'replied' | 'spam') => Promise<void>;
}) {
  return (
    <div className="space-y-5 lg:col-span-5">
      {/* Customer / Reporter Contact Card */}
      <section className="overflow-hidden rounded border border-border bg-surface shadow-sm">
        <div className="border-b border-border bg-surface-warm px-5 py-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
            {isReport ? 'Reporter Contact' : 'Customer Contact'}
          </h2>
        </div>

        <div className="space-y-3 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-brand-primary">
              <User className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink-primary">{customerName}</p>
              <p className="text-[11px] text-ink-secondary">
                {isReport ? 'Marketplace Reporter' : 'Marketplace Customer'}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {item.customerPhone && (
              <a
                href={`tel:${item.customerPhone}`}
                className="flex items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-primary"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                  <span className="truncate">{item.customerPhone}</span>
                </span>
                <span className="text-[10px] font-semibold uppercase text-brand-primary">Call</span>
              </a>
            )}

            {item.customerEmail && (
              <a
                href={`mailto:${item.customerEmail}`}
                className="flex items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 text-xs font-medium text-ink-primary transition-colors hover:border-brand-primary"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                  <span className="truncate">{item.customerEmail}</span>
                </span>
                <span className="text-[10px] font-semibold uppercase text-brand-primary">Email</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Admin Resolution Card */}
      <section className="overflow-hidden rounded border border-border bg-surface shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-warm px-5 py-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
            Admin Resolution
          </h2>
          {isResolved && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-secondary">
              <Lock className="h-3 w-3" />
              Locked
            </span>
          )}
        </div>

        <div className="space-y-4 p-5">
          {feedback && (
            <p
              className={`rounded border px-3 py-2 text-xs font-semibold ${
                feedback.kind === 'err'
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="admin-resolution-note"
              className="block text-xs font-semibold text-ink-primary"
            >
              Resolution Note
            </label>
            <textarea
              id="admin-resolution-note"
              rows={4}
              disabled={isResolved || busy}
              readOnly={isResolved}
              placeholder={
                isResolved
                  ? 'No resolution note recorded.'
                  : 'Write an optional internal resolution note...'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={`w-full rounded border px-3 py-2.5 text-xs leading-relaxed transition-colors focus:outline-none ${
                isResolved
                  ? 'cursor-not-allowed border-border bg-surface-warm text-ink-secondary'
                  : 'border-border bg-background text-ink-primary focus:border-brand-primary'
              }`}
            />
            {isResolved && item.repliedAt && (
              <p className="text-[11px] text-ink-secondary">
                Action recorded on {formatInquiryDateTime(item.repliedAt)}
              </p>
            )}
          </div>

          {isResolved ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onUpdateStatus('new')}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded border border-border bg-surface-warm px-4 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary hover:bg-background disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo Resolution
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateStatus('replied')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded bg-brand-primary px-3 text-xs font-bold text-white transition-colors hover:bg-brand-secondary disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Replied
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateStatus('spam')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-danger transition-colors hover:bg-rose-600 hover:text-white disabled:opacity-50"
              >
                <Ban className="h-3.5 w-3.5" />
                Spam
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
