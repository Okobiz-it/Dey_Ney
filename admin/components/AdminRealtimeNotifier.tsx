'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { Flag, MessageSquare, MessagesSquare, X } from 'lucide-react';
import { SOCKET_BASE_URL } from '@/lib/api';

interface LiveToast {
  id: string;
  kind: 'inquiry' | 'report' | 'chat';
  title: string;
  body: string;
  href: string;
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
  const qc = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const [toasts, setToasts] = useState<LiveToast[]>([]);

  // Request browser Notification permission cleanly on first admin click if not yet decided
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'default') return;

    const requestOnGesture = () => {
      void Notification.requestPermission().catch(() => undefined);
      window.removeEventListener('click', requestOnGesture);
    };
    window.addEventListener('click', requestOnGesture, { once: true });
    return () => {
      window.removeEventListener('click', requestOnGesture);
    };
  }, []);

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
      auth: { clientType: 'portal' },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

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

        playSubtleAlertTone();
        fireBrowserPush(title, summary || 'Click to view details', href, `inq-${payload.id}`);
        pushToast({
          id: `inq-${payload.id}-${Date.now()}`,
          kind: isReport ? 'report' : 'inquiry',
          title,
          body: summary || 'New submission received.',
          href,
        });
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

        const title = `New Live Chat · ${payload.guestDisplayName || 'Customer'}`;
        const body = payload.lastMessagePreview || payload.productTitle || 'Sent a new message';
        const href = '/admin/chats';

        playSubtleAlertTone();
        fireBrowserPush(title, body, href, `chat-${payload.conversationId || 'msg'}`);
        pushToast({
          id: `chat-${payload.conversationId || 'msg'}-${Date.now()}`,
          kind: 'chat',
          title,
          body,
          href,
        });
      }
    );

    socket.on('admin:counts_changed', () => {
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      void qc.invalidateQueries({ queryKey: ['admin-inquiries'] });
      void qc.invalidateQueries({ queryKey: ['portal-conversations'] });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [qc, router]);

  if (toasts.length === 0) return null;

  return (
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
                : toast.kind === 'chat'
                ? 'bg-amber-50 text-amber-700'
                : 'bg-emerald-50 text-brand-primary'
            }`}
          >
            {toast.kind === 'report' ? (
              <Flag className="h-4 w-4" />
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
  );
}
