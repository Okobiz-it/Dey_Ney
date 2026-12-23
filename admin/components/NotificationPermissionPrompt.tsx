'use client';

import { BellRing, X } from 'lucide-react';

export function NotificationPermissionPrompt({
  permState,
  requestingPerm,
  quietBlockedHint,
  onEnable,
  onDismiss,
}: {
  permState: 'default' | 'denied';
  requestingPerm: boolean;
  quietBlockedHint: boolean;
  onEnable: () => void;
  onDismiss: () => void;
}) {
  return (
    <aside
      role="status"
      aria-label="Enable browser notifications"
      className="fixed right-4 top-16 z-50 w-80 overflow-hidden rounded border border-amber-200 bg-surface shadow-lg"
    >
      <div className="flex items-start gap-3 p-3">
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded border border-emerald-200 bg-[#0C3B32] text-amber-300">
          <svg viewBox="0 0 36 36" fill="none" className="h-7 w-7" aria-hidden="true">
            <circle
              cx="18"
              cy="18"
              r="15"
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.2"
              strokeDasharray="3 2"
            />
            <path
              d="M18 9.5a5.5 5.5 0 0 0-5.5 5.5v3.2l-1.3 2.1a.6.6 0 0 0 .5.9h12.6a.6.6 0 0 0 .5-.9l-1.3-2.1V15A5.5 5.5 0 0 0 18 9.5Z"
              fill="currentColor"
              fillOpacity="0.18"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M16 23a2 2 0 0 0 4 0"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="25.5" cy="10.5" r="2.5" fill="#10B981" />
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-ink-primary">Enable Notifications</p>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification prompt"
              className="-mr-1 -mt-0.5 rounded p-0.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
            Allow browser alerts so you don&apos;t miss incoming orders, live chat messages, and
            customer inquiries.
          </p>

          {permState === 'default' ? (
            <div className="mt-2 space-y-1.5">
              <button
                type="button"
                disabled={requestingPerm}
                onClick={onEnable}
                className="inline-flex items-center gap-1.5 rounded bg-[#0C3B32] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-brand-secondary disabled:opacity-60"
              >
                <BellRing className="h-3 w-3 text-amber-300" />
                {requestingPerm ? 'Waiting for browser...' : 'Allow Notifications'}
              </button>
              {quietBlockedHint && (
                <p className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] leading-snug text-amber-900">
                  Browser hid the prompt. Click the site icon left of the URL and set Notifications
                  to <strong>Allow</strong>.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-1.5 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-800">
              Blocked in browser settings. Allow notifications via the site icon in your address
              bar.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
