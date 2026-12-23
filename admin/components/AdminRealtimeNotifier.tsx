'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { BellRing, Flag, MessageSquare, MessagesSquare, ShoppingBag, X } from 'lucide-react';
import {
  getStoredAccessToken,
  portalFetch,
  refreshPortalSession,
  SOCKET_BASE_URL,
} from '@/lib/api';

interface LiveToast {
  id: string;
  kind: 'inquiry' | 'report' | 'chat' | 'order';
  title: string;
  body: string;
  href: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function playSubtleAlertTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 350);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function AdminRealtimeNotifier() {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const pathnameRef = useRef(pathname);
  const refreshAttemptedRef = useRef(false);
  const [toasts, setToasts] = useState<LiveToast[]>([]);
  const [permState, setPermState] = useState<'granted' | 'default' | 'denied' | 'unsupported'>('granted');
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [requestingPerm, setRequestingPerm] = useState(false);
  const [quietBlockedHint, setQuietBlockedHint] = useState(false);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const registerWebPush = useCallback(async () => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      Notification.permission !== 'granted'
    ) {
      return;
    }
    try {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const registration = await navigator.serviceWorker.ready;
      const keyRes = await portalFetch<{ publicKey: string }>('/notifications/push/vapid-key');
      const publicKey = keyRes.data?.publicKey;
      if (!publicKey) return;
      const targetKey = urlBase64ToUint8Array(publicKey);

      let subscription = await registration.pushManager.getSubscription();
      if (subscription?.options?.applicationServerKey) {
        const existingKey = new Uint8Array(subscription.options.applicationServerKey);
        const matches =
          existingKey.length === targetKey.length &&
          existingKey.every((byte, idx) => byte === targetKey[idx]);
        if (!matches) {
          await subscription.unsubscribe().catch(() => undefined);
          subscription = null;
        }
      }

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: targetKey as unknown as BufferSource,
        });
      }
      const subJson = subscription.toJSON();
      if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
        await portalFetch('/notifications/push/subscribe', {
          method: 'POST',
          body: JSON.stringify({
            endpoint: subJson.endpoint,
            keys: {
              p256dh: subJson.keys.p256dh,
              auth: subJson.keys.auth,
            },
          }),
        });
      }
    } catch {
      // Push service may be unavailable in restricted offline environments; Socket.IO notifications remain active
    }
  }, []);

  // Check browser Notification permission live; hide prompt immediately when granted
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermState('unsupported');
      return;
    }
    const syncPermission = () => {
      setPermState(Notification.permission);
      if (Notification.permission === 'granted') {
        setPromptDismissed(true);
        void registerWebPush();
      }
    };
    syncPermission();

    let statusObj: PermissionStatus | null = null;
    if (navigator.permissions?.query) {
      void navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          statusObj = status;
          status.onchange = syncPermission;
        })
        .catch(() => undefined);
    }

    return () => {
      if (statusObj) statusObj.onchange = null;
    };
  }, [registerWebPush]);

  const handleEnableNotifications = () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      setPermState('granted');
      setPromptDismissed(true);
      void registerWebPush();
      return;
    }
    if (Notification.permission === 'denied') {
      setPermState('denied');
      return;
    }

    setRequestingPerm(true);
    setQuietBlockedHint(false);

    const onResult = (result: NotificationPermission) => {
      setRequestingPerm(false);
      setPermState(result);
      if (result === 'granted') {
        setPromptDismissed(true);
        void registerWebPush();
      } else if (result === 'default') {
        // Chrome may suppress the native dialog when dismissed previously (Quiet UI)
        setQuietBlockedHint(true);
      }
    };

    try {
      const maybePromise = Notification.requestPermission(onResult);
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(onResult).catch(() => {
          setRequestingPerm(false);
          setPermState(Notification.permission);
        });
      }
    } catch {
      setRequestingPerm(false);
      setPermState(Notification.permission);
    }
  };

  useEffect(() => {
    const pushToast = (toast: LiveToast) => {
      setToasts((prev) => [toast, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 7000);
    };

    const fireBrowserPush = (title: string, body: string, href: string, tag: string) => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;
      try {
        const n = new Notification(title, {
          body,
          icon: '/images/deyney-icon.png',
          tag,
        });
        n.onclick = () => {
          window.focus();
          router.push(href);
          n.close();
        };
      } catch {
        // Ignore browser notification errors
      }
    };

    const socket = io(SOCKET_BASE_URL, {
      withCredentials: true,
      auth: {
        clientType: 'portal',
        token: getStoredAccessToken() || undefined,
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      refreshAttemptedRef.current = false;
    });

    socket.on('connect_error', async () => {
      if (refreshAttemptedRef.current) return;
      refreshAttemptedRef.current = true;
      try {
        const refreshed = await refreshPortalSession();
        if (refreshed && socketRef.current) {
          socketRef.current.auth = {
            clientType: 'portal',
            token: getStoredAccessToken() || undefined,
          };
          socketRef.current.connect();
        }
      } catch {
        // Ignore network errors
      }
    });

    socket.on(
      'inquiry:new',
      (payload: {
        id: string;
        entryType?: 'inquiry' | 'report';
        customerName?: string;
        productTitle?: string;
        reportReason?: string;
        message?: string;
      }) => {
        void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
        void qc.invalidateQueries({ queryKey: ['admin-inquiries'] });

        const isReport = payload.entryType === 'report';
        const title = isReport ? 'New Seller Report' : 'New Customer Inquiry';
        const summary = [
          payload.customerName,
          payload.reportReason || payload.productTitle || payload.message,
        ]
          .filter(Boolean)
          .join(' · ');
        const href = payload.id ? `/admin/inquiries/${payload.id}` : '/admin/inquiries';
        const isTabVisible =
          typeof document !== 'undefined' && document.visibilityState === 'visible';

        fireBrowserPush(
          title,
          summary || 'Click to view details',
          href,
          `inq-${payload.id}-${Date.now()}`
        );

        if (isTabVisible) {
          playSubtleAlertTone();
          pushToast({
            id: `inq-${payload.id}-${Date.now()}`,
            kind: isReport ? 'report' : 'inquiry',
            title,
            body: summary || 'New submission received.',
            href,
          });
        }
      }
    );

    socket.on(
      'conversation:updated',
      (payload: {
        conversationId?: string;
        guestDisplayName?: string;
        productTitle?: string;
        lastMessagePreview?: string;
        isNewVisitorMessage?: boolean;
      }) => {
        void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
        void qc.invalidateQueries({ queryKey: ['portal-conversations'] });

        if (!payload?.isNewVisitorMessage) return;

        const isTabVisible =
          typeof document !== 'undefined' && document.visibilityState === 'visible';
        const isOnChatWindow = Boolean(pathnameRef.current?.startsWith('/admin/chats'));

        // If admin is actively viewing the chat window, suppress both push notification and bottom-right popup
        if (isOnChatWindow && isTabVisible) {
          return;
        }

        const title = `New Live Chat · ${payload.guestDisplayName || 'Customer'}`;
        const body = payload.lastMessagePreview || payload.productTitle || 'Sent a new message';
        const href = '/admin/chats';

        // If admin is active on the admin panel (visible tab), no browser push notification is needed for chat;
        // show in-app toast + tone on non-chat admin pages, and only fire browser push when admin tab is inactive/hidden.
        if (isTabVisible) {
          playSubtleAlertTone();
          pushToast({
            id: `chat-${payload.conversationId || 'msg'}-${Date.now()}`,
            kind: 'chat',
            title,
            body,
            href,
          });
        } else {
          fireBrowserPush(
            title,
            body,
            href,
            `chat-${payload.conversationId || 'msg'}-${Date.now()}`
          );
        }
      }
    );

    socket.on(
      'order:new',
      (payload: {
        id: string;
        orderNumber?: string;
        customerName?: string;
        productTitle?: string;
        quantity?: number;
        totalAmount?: number;
      }) => {
        void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
        void qc.invalidateQueries({ queryKey: ['admin-orders'] });

        const title = payload.orderNumber ? `New Order · ${payload.orderNumber}` : 'New Customer Order';
        const summary = [
          payload.customerName,
          payload.productTitle
            ? `${payload.productTitle}${payload.quantity ? ` × ${payload.quantity}` : ''}`
            : undefined,
          typeof payload.totalAmount === 'number' ? `৳${payload.totalAmount}` : undefined,
        ]
          .filter(Boolean)
          .join(' · ');
        const href = payload.id ? `/admin/orders/${payload.id}` : '/admin/orders';
        const isTabVisible =
          typeof document !== 'undefined' && document.visibilityState === 'visible';

        fireBrowserPush(
          title,
          summary || 'A new order has arrived.',
          href,
          `order-${payload.id}-${Date.now()}`
        );

        if (isTabVisible) {
          playSubtleAlertTone();
          pushToast({
            id: `order-${payload.id}-${Date.now()}`,
            kind: 'order',
            title,
            body: summary || 'New customer order received.',
            href,
          });
        }
      }
    );

    socket.on('order:updated', () => {
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-order-detail'] });
    });

    socket.on('approval:new', () => {
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
    });

    socket.on('admin:counts_changed', () => {
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      void qc.invalidateQueries({ queryKey: ['admin-inquiries'] });
      void qc.invalidateQueries({ queryKey: ['admin-orders'] });
      void qc.invalidateQueries({ queryKey: ['admin-order-detail'] });
      void qc.invalidateQueries({ queryKey: ['portal-conversations'] });
      void qc.invalidateQueries({ queryKey: ['admin-moderation-queue'] });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [qc, router]);

  const isLoginRoute =
    Boolean(pathname?.startsWith('/admin/login')) || Boolean(pathname?.startsWith('/vendor/login'));
  const showPermissionPrompt =
    !isLoginRoute &&
    !promptDismissed &&
    (permState === 'default' || permState === 'denied');

  return (
    <>
      {showPermissionPrompt && (
        <aside
          role="status"
          aria-label="Enable browser notifications"
          className="fixed right-4 top-16 z-50 w-80 overflow-hidden rounded border border-amber-200 bg-surface shadow-lg"
        >
          <div className="flex items-start gap-3 p-3">
            {/* Compact vector illustration */}
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded border border-emerald-200 bg-[#0C3B32] text-amber-300">
              <svg
                viewBox="0 0 36 36"
                fill="none"
                className="h-7 w-7"
                aria-hidden="true"
              >
                <circle cx="18" cy="18" r="15" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" strokeDasharray="3 2" />
                <path
                  d="M18 9.5a5.5 5.5 0 0 0-5.5 5.5v3.2l-1.3 2.1a.6.6 0 0 0 .5.9h12.6a.6.6 0 0 0 .5-.9l-1.3-2.1V15A5.5 5.5 0 0 0 18 9.5Z"
                  fill="currentColor"
                  fillOpacity="0.18"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path d="M16 23a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="25.5" cy="10.5" r="2.5" fill="#10B981" />
              </svg>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-bold text-ink-primary">Enable Notifications</p>
                <button
                  type="button"
                  onClick={() => setPromptDismissed(true)}
                  aria-label="Dismiss notification prompt"
                  className="-mr-1 -mt-0.5 rounded p-0.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                Allow browser alerts so you don&apos;t miss incoming orders, live chat messages, and customer inquiries.
              </p>

              {permState === 'default' ? (
                <div className="mt-2 space-y-1.5">
                  <button
                    type="button"
                    disabled={requestingPerm}
                    onClick={handleEnableNotifications}
                    className="inline-flex items-center gap-1.5 rounded bg-[#0C3B32] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-brand-secondary disabled:opacity-60"
                  >
                    <BellRing className="h-3 w-3 text-amber-300" />
                    {requestingPerm ? 'Waiting for browser...' : 'Allow Notifications'}
                  </button>
                  {quietBlockedHint && (
                    <p className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] leading-snug text-amber-900">
                      Browser hid the prompt. Click the site icon left of the URL and set Notifications to <strong>Allow</strong>.
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-1.5 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-800">
                  Blocked in browser settings. Allow notifications via the site icon in your address bar.
                </p>
              )}
            </div>
          </div>
        </aside>
      )}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-start gap-3 rounded border border-border bg-surface p-3.5 shadow-lg transition-all"
            >
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded ${
                  toast.kind === 'report'
                    ? 'bg-rose-50 text-danger'
                    : toast.kind === 'order'
                    ? 'bg-sky-50 text-sky-700'
                    : toast.kind === 'chat'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-brand-primary'
                }`}
              >
                {toast.kind === 'report' ? (
                  <Flag className="h-4 w-4" />
                ) : toast.kind === 'order' ? (
                  <ShoppingBag className="h-4 w-4" />
                ) : toast.kind === 'chat' ? (
                  <MessagesSquare className="h-4 w-4" />
                ) : (
                  <MessageSquare className="h-4 w-4" />
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                  router.push(toast.href);
                }}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate text-xs font-bold text-ink-primary">{toast.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">{toast.body}</p>
              </button>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                aria-label="Dismiss notification"
                className="rounded p-1 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
