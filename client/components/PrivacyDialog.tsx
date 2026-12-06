'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ShieldCheck, Trash2, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useMarketplaceUi } from './Providers';
import { useQueryClient } from '@tanstack/react-query';

interface PrivacyState {
  trackingOptOut: boolean;
  signalCount: number;
  recentSearchCount: number;
  preferredCategoryCount: number;
}

export function PrivacyDialog() {
  const { isPrivacyOpen, closePrivacy } = useMarketplaceUi();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const queryClient = useQueryClient();

  const [state, setState] = useState<PrivacyState | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isPrivacyOpen) {
      if (!dialog.open) dialog.showModal();
      setStatusMsg(null);
      setLoading(true);
      apiFetch<PrivacyState>('/events/privacy')
        .then((res) => setState(res.data))
        .catch(() => setState(null))
        .finally(() => setLoading(false));
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isPrivacyOpen]);

  // Fallback light-dismiss for browsers without native closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) closePrivacy();
      pressedOutside = false;
    };
    const onClose = () => {
      dialog.returnValue = '';
      closePrivacy();
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    dialog.addEventListener('close', onClose);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
      dialog.removeEventListener('close', onClose);
    };
  }, [closePrivacy]);

  const toggleOptOut = async () => {
    if (!state) return;
    setLoading(true);
    try {
      const next = !state.trackingOptOut;
      await apiFetch('/events/privacy', {
        method: 'PATCH',
        body: JSON.stringify({ trackingOptOut: next }),
      });
      setState({ ...state, trackingOptOut: next });
      setStatusMsg(
        next
          ? 'Personalized tracking disabled. You will now see general trending products.'
          : 'Personalized recommendations re-enabled.'
      );
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    } catch (e) {
      setStatusMsg((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const resetPreferences = async () => {
    setLoading(true);
    try {
      await apiFetch('/events/reset', { method: 'POST' });
      window.sessionStorage.removeItem('bh_recent_searches');
      setState((prev) =>
        prev
          ? { ...prev, signalCount: 0, recentSearchCount: 0, preferredCategoryCount: 0 }
          : null
      );
      setStatusMsg('Your anonymous browsing preferences and search history have been cleared.');
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    } catch (e) {
      setStatusMsg((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-[min(92vw,32rem)] rounded-2xl border border-border bg-surface p-6 text-ink-primary shadow-xl"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-brand-primary">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 id={titleId} className="text-lg font-bold text-ink-primary">
              Privacy & Personalization
            </h1>
            <p className="text-xs text-ink-secondary">Anonymous discovery controls — no account needed</p>
          </div>
        </div>
        <button
          type="button"
          onClick={closePrivacy}
          autoFocus
          aria-label="Close privacy settings"
          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 space-y-4 text-sm text-ink-secondary">
        <p>
          DeyNey uses a random, first-party cookie without personal identifiers or device
          fingerprinting to personalize recommendations from your product views and searches.
        </p>

        <div className="rounded-xl border border-border bg-surface-warm p-3.5 text-xs">
          {loading && !state ? (
            <p>Loading your anonymous preference summary...</p>
          ) : state ? (
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div>
                <dt className="text-ink-secondary">Signals</dt>
                <dd className="mt-0.5 text-base font-bold text-ink-primary">{state.signalCount}</dd>
              </div>
              <div>
                <dt className="text-ink-secondary">Categories</dt>
                <dd className="mt-0.5 text-base font-bold text-ink-primary">
                  {state.preferredCategoryCount}
                </dd>
              </div>
              <div>
                <dt className="text-ink-secondary">Searches</dt>
                <dd className="mt-0.5 text-base font-bold text-ink-primary">{state.recentSearchCount}</dd>
              </div>
            </dl>
          ) : (
            <p>Preference summary unavailable right now.</p>
          )}
        </div>

        {statusMsg && (
          <div role="status" aria-live="polite" className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
            {statusMsg}
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={loading || !state}
            onClick={toggleOptOut}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink-primary hover:bg-surface-warm disabled:opacity-50"
          >
            {state?.trackingOptOut ? 'Enable Personalization' : 'Disable Personalization'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={resetPreferences}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear My History
          </button>
        </div>
      </div>
    </dialog>
  );
}
