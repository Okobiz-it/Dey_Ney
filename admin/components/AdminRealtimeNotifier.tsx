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
import { NotificationPermissionPrompt } from './NotificationPermissionPrompt';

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
  const [permChecked, setPermChecked] = useState(false);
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

  // Verify browser Notification permission via BOTH Notification.permission and Permissions API
  // before ever showing the top-right prompt; if already granted, never display it.
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermState('unsupported');
      setPermChecked(true);
      return;
    }

    let cancelled = false;
    let statusObj: PermissionStatus | null = null;

    const applyPermission = (next: 'granted' | 'default' | 'denied') => {
      if (cancelled) return;
      setPermState(next);
      if (next === 'granted') {
        setPromptDismissed(true);
        setQuietBlockedHint(false);
        void registerWebPush();
      }
      setPermChecked(true);
    };

    const checkPermission = async () => {
      // Fast-path: Notification API already confirms granted
      if (Notification.permission === 'granted') {
        applyPermission('granted');
        return;
      }

      if (navigator.permissions?.query) {
        try {
          const status = await navigator.permissions.query({
            name: 'notifications' as PermissionName,
          });
          if (cancelled) return;
          if (!statusObj) {
            statusObj = status;
            status.onchange = () => {
              void checkPermission();
            };
          }
          if (status.state === 'granted') {
            applyPermission('granted');
            return;
          }
          if (status.state === 'denied' || Notification.permission === 'denied') {
            applyPermission('denied');
            return;
          }
          applyPermission('default');
          return;
        } catch {
          // Permissions API unsupported or blocked; fall back to Notification.permission
        }
      }

      applyPermission(Notification.permission);
    };

    void checkPermission();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkPermission();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      if (statusObj) statusObj.onchange = null;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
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

  const isLoginRoute = Boolean(pathname?.startsWith('/admin/login'));
  const showPermissionPrompt =
    !isLoginRoute &&
    permChecked &&
    !promptDismissed &&
    (permState === 'default' || permState === 'denied');

  return (
    <>
      {showPermissionPrompt && (
        <NotificationPermissionPrompt
          permState={permState}
          requestingPerm={requestingPerm}
          quietBlockedHint={quietBlockedHint}
          onEnable={handleEnableNotifications}
          onDismiss={() => setPromptDismissed(true)}
        />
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
