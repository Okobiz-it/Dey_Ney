'use client';

import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Yes',
  cancelLabel = 'No',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      onCancel();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onCancel]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="w-[min(92vw,24rem)] rounded border border-border bg-surface p-6 text-ink-primary shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex flex-col items-center text-center">
        <span
          className={`flex h-11 w-11 items-center justify-center rounded border ${
            tone === 'danger'
              ? 'border-rose-200 bg-rose-50 text-danger'
              : 'border-emerald-200 bg-emerald-50 text-brand-primary'
          }`}
        >
          {tone === 'danger' ? (
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          )}
        </span>

        <h1 id={titleId} className="mt-3.5 text-sm font-bold text-ink-primary">
          {title}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{description}</p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          autoFocus
          disabled={busy}
          onClick={onCancel}
          className="min-h-[38px] rounded border border-border bg-background px-4 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-warm disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`min-h-[38px] rounded px-4 text-xs font-bold text-white transition-opacity disabled:opacity-50 ${
            tone === 'danger'
              ? 'bg-danger hover:opacity-90'
              : 'bg-brand-primary hover:bg-brand-secondary'
          }`}
        >
          {busy ? 'Working...' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
