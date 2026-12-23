'use client';

import { AlertTriangle, RotateCcw, Save, Trash2, X } from 'lucide-react';

export interface CategoryOption {
  _id: string;
  name: string;
  parentId?: string | null;
  attributeSchema?: string[];
}

export interface UploadedImage {
  url: string;
  key?: string;
  alt?: string;
  type?: 'image' | 'video';
  videoId?: string;
  isMain: boolean;
  variants?: { thumb?: string; medium?: string };
}

export interface ProductFormProps {
  mode: 'admin_create' | 'admin_edit';
  initialProduct?: any;
}

export function ProductFormDraftModals({
  showExitPopup,
  restorableDraft,
  initialProduct,
  errorMsg,
  successMsg,
  saving,
  uploading,
  onCloseExit,
  onDiscardExit,
  onSaveDraftAndExit,
  onClearLocalDraft,
  onApplyRestoredDraft,
}: {
  showExitPopup: boolean;
  restorableDraft: { savedAt: number; data: any } | null;
  initialProduct?: any;
  errorMsg: string | null;
  successMsg: string | null;
  saving: boolean;
  uploading: boolean;
  onCloseExit: () => void;
  onDiscardExit: () => void;
  onSaveDraftAndExit: () => void;
  onClearLocalDraft: () => void;
  onApplyRestoredDraft: () => void;
}) {
  return (
    <>
      {showExitPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-draft-popup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseExit();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-amber-200 bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="unsaved-draft-popup-title" className="text-base font-bold text-ink-primary">
                    Unsaved Changes
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    You have unsaved edits on this product. Would you like to save them as a draft before leaving or discard your changes?
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseExit}
                aria-label="Close popup"
                className="rounded p-1.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={onDiscardExit}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-danger hover:bg-rose-600 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Discard Draft
              </button>
              <button
                type="button"
                onClick={onCloseExit}
                className="inline-flex min-h-[38px] items-center rounded border border-border bg-background px-3.5 text-xs font-semibold text-ink-primary hover:bg-surface-warm"
              >
                Keep Editing
              </button>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={onSaveDraftAndExit}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-semibold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Draft &amp; Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {restorableDraft && !showExitPopup && (
        <div
          role="status"
          className="sticky top-3 z-40 flex flex-wrap items-center justify-between gap-3 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-md"
        >
          <div className="flex items-center gap-2.5">
            <RotateCcw className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-bold">Unsaved draft available</p>
              <p className="text-[11px] text-amber-800">
                You made edits earlier without saving ({new Date(restorableDraft.savedAt).toLocaleTimeString()}).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearLocalDraft}
              className="rounded border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
            >
              Discard Draft
            </button>
            <button
              type="button"
              onClick={onApplyRestoredDraft}
              className="rounded bg-brand-primary px-3 py-1.5 font-semibold text-white hover:bg-brand-secondary"
            >
              Restore Draft
            </button>
          </div>
        </div>
      )}

      {initialProduct?.status === 'rejected' && initialProduct.rejectionReason && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 shadow-sm">
          <strong>Moderation Rejection Reason:</strong> {initialProduct.rejectionReason}
        </div>
      )}

      {initialProduct?.hasPendingRevision && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          A revision of this approved listing is currently awaiting administrator re-approval. Your
          previously approved version remains live on the marketplace until reviewed.
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 shadow-sm">
          {successMsg}
        </div>
      )}
    </>
  );
}
