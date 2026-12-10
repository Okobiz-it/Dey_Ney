'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCheck,
  Clock,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { formatCompactCount, portalFetch, SOCKET_BASE_URL } from '@/lib/api';

interface PortalConversation {
  _id: string;
  guestDisplayName: string;
  guestContactOptional?: string;
  productTitleSnapshot: string;
  vendorId?: { businessName: string } | null;
  ownershipType: 'vendor' | 'admin';
  lastMessagePreview?: string;
  lastMessageAt: string;
  unreadByVendor: number;
}

interface PortalMessage {
  _id?: string;
  clientMessageId: string;
  senderType: 'visitor' | 'vendor' | 'admin' | 'system';
  body: string;
  productTitle?: string;
  createdAt: string;
  readAt?: string | null;
  deliveryState?: 'sending' | 'sent' | 'failed';
}

const CHAT_DOODLE_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="148" height="148" viewBox="0 0 148 148" fill="none">
    <path d="M20 26h22a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H28l-6 5v-5h-2a4 4 0 0 1-4-4V30a4 4 0 0 1 4-4Z" stroke="#0F5C46" stroke-opacity="0.075" stroke-width="1.4"/>
    <path d="M102 22h14l2 14h-18l2-14Zm3 0a4 4 0 0 1 8 0" stroke="#C48A3A" stroke-opacity="0.09" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 94l8-8 9 9-8 8-9-9Z" stroke="#0F5C46" stroke-opacity="0.07" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="37" cy="93" r="1.4" fill="#0F5C46" fill-opacity="0.08"/>
    <path d="M98 88h22a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-3v5l-6-5H98a4 4 0 0 1-4-4V92a4 4 0 0 1 4-4Z" stroke="#0F5C46" stroke-opacity="0.075" stroke-width="1.4"/>
    <path d="M72 58l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7L72 58Z" stroke="#C48A3A" stroke-opacity="0.09" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M22 126c4-4 10-4 14 0m94-58c3-3 7-3 10 0" stroke="#0F5C46" stroke-opacity="0.06" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`
);

const CHAT_DOODLE_BG_STYLE: React.CSSProperties = {
  backgroundColor: '#F3EFE6',
  backgroundImage: `url("data:image/svg+xml,${CHAT_DOODLE_SVG}")`,
  backgroundRepeat: 'repeat',
  backgroundSize: '148px 148px',
};

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-BD', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function PortalChatView({ heading }: { heading: string }) {
  const qc = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guestTypingClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [connected, setConnected] = useState(false);
  const [guestTyping, setGuestTyping] = useState(false);

  const emitTypingStop = (convId?: string | null) => {
    const targetId = convId ?? selectedIdRef.current;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (isTypingRef.current && targetId && socketRef.current?.connected) {
      socketRef.current.emit('typing:stop', { conversationId: targetId });
    }
    isTypingRef.current = false;
  };

  useEffect(() => {
    selectedIdRef.current = selectedId;
    setGuestTyping(false);
  }, [selectedId]);

  const convsQuery = useQuery({
    queryKey: ['portal-conversations'],
    queryFn: () => portalFetch<PortalConversation[]>('/conversations/portal').then((r) => r.data),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!selectedId && convsQuery.data?.length) {
      setSelectedId(convsQuery.data[0]._id);
    }
  }, [convsQuery.data, selectedId]);

  useEffect(() => {
    const socket = io(SOCKET_BASE_URL, {
      withCredentials: true,
      auth: { clientType: 'portal' },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const cid = selectedIdRef.current;
      if (cid) {
        socket.emit('conversation:join', { conversationId: cid });
        portalFetch<{ messages: PortalMessage[] }>(`/conversations/portal/${cid}/messages`)
          .then((res) => {
            if (String(selectedIdRef.current) !== cid) return;
            setMessages(res.data.messages.map((m) => ({ ...m, deliveryState: 'sent' })));
            void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
          })
          .catch(() => undefined);
      }
    });
    socket.on('disconnect', () => {
      setConnected(false);
      setGuestTyping(false);
    });

    socket.on('message:new', (msg: PortalMessage & { conversationId: string }) => {
      if (msg.senderType === 'visitor') {
        setGuestTyping(false);
        if (guestTypingClearRef.current) {
          clearTimeout(guestTypingClearRef.current);
          guestTypingClearRef.current = null;
        }
      }
      if (String(msg.conversationId) === String(selectedIdRef.current)) {
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.clientMessageId === msg.clientMessageId);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = { ...msg, deliveryState: 'sent' };
            return copy;
          }
          return [...prev, { ...msg, deliveryState: 'sent' }];
        });
        // Admin is actively viewing this thread: mark incoming visitor message as read immediately
        if (msg.senderType === 'visitor') {
          socket.emit('conversation:mark_read', { conversationId: String(msg.conversationId) });
          void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
          void convsQuery.refetch();
          return;
        }
      }
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      void convsQuery.refetch();
    });

    socket.on('conversation:updated', () => {
      void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
      void convsQuery.refetch();
    });

    socket.on(
      'messages:read',
      (data: { conversationId: string; readerType: 'visitor' | 'admin'; readAt: string }) => {
        if (
          data.readerType === 'visitor' &&
          String(data.conversationId) === String(selectedIdRef.current)
        ) {
          setMessages((prev) =>
            prev.map((m) =>
              m.senderType !== 'visitor' && !m.readAt ? { ...m, readAt: data.readAt } : m
            )
          );
        }
      }
    );

    socket.on('typing:update', (data: { conversationId: string; senderType: string; isTyping: boolean }) => {
      if (String(data.conversationId) === String(selectedIdRef.current) && data.senderType === 'visitor') {
        if (guestTypingClearRef.current) {
          clearTimeout(guestTypingClearRef.current);
          guestTypingClearRef.current = null;
        }
        if (data.isTyping) {
          setGuestTyping(true);
          guestTypingClearRef.current = setTimeout(() => {
            setGuestTyping(false);
          }, 4000);
        } else {
          setGuestTyping(false);
        }
      }
    });

    return () => {
      emitTypingStop();
      if (guestTypingClearRef.current) {
        clearTimeout(guestTypingClearRef.current);
        guestTypingClearRef.current = null;
      }
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    portalFetch<{ messages: PortalMessage[] }>(`/conversations/portal/${selectedId}/messages`)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.data.messages.map((m) => ({ ...m, deliveryState: 'sent' })));
        socketRef.current?.emit('conversation:join', { conversationId: selectedId });
        void qc.invalidateQueries({ queryKey: ['admin-unread-counts'] });
        void convsQuery.refetch();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, guestTyping]);

  const sendReply = async (e?: React.FormEvent, textOverride?: string, retryId?: string) => {
    e?.preventDefault();
    const body = (textOverride ?? draft).trim();
    if (!body || !selectedId) return;

    emitTypingStop(selectedId);

    const clientMessageId =
      retryId || `srv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    if (!retryId) setDraft('');

    const optimistic: PortalMessage = {
      clientMessageId,
      senderType: 'vendor',
      body,
      createdAt: new Date().toISOString(),
      deliveryState: 'sending',
    };

    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.clientMessageId === clientMessageId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = optimistic;
        return copy;
      }
      return [...prev, optimistic];
    });

    const socket = socketRef.current;
    if (socket && socket.connected) {
      socket.emit('message:send', { conversationId: selectedId, clientMessageId, body }, (ack: any) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.clientMessageId === clientMessageId
              ? {
                  ...(ack?.message || m),
                  readAt: ack?.message?.readAt || m.readAt,
                  deliveryState: ack?.ok ? 'sent' : 'failed',
                }
              : m
          )
        );
        void convsQuery.refetch();
      });
    } else {
      try {
        const res = await portalFetch<PortalMessage>(`/conversations/portal/${selectedId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ clientMessageId, body }),
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.clientMessageId === clientMessageId ? { ...res.data, deliveryState: 'sent' } : m
          )
        );
        void convsQuery.refetch();
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.clientMessageId === clientMessageId ? { ...m, deliveryState: 'failed' } : m
          )
        );
      }
    }
  };

  const convs = convsQuery.data || [];
  const filteredConvs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return convs;
    return convs.filter(
      (c) =>
        c.guestDisplayName.toLowerCase().includes(q) ||
        c.productTitleSnapshot.toLowerCase().includes(q) ||
        (c.lastMessagePreview || '').toLowerCase().includes(q)
    );
  }, [convs, searchTerm]);

  const activeConv = convs.find((c) => c._id === selectedId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">{heading}</h1>
          <p className="text-xs text-ink-secondary">
            Unified customer threads &middot; Offline messages are saved automatically for 24 hours
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
            <Clock className="h-3.5 w-3.5 text-brand-primary" />
            24h auto-clear
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium ${
              connected ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'Live Presence Connected' : 'Connecting...'}
          </span>
        </div>
      </div>

      <div className="grid h-[calc(100vh-10.5rem)] min-h-[32rem] overflow-hidden rounded border border-border bg-surface shadow-sm md:grid-cols-12">
        {/* Conversation list */}
        <aside className="flex flex-col overflow-hidden border-b border-border bg-surface md:col-span-4 md:border-b-0 md:border-r">
          <div className="border-b border-border bg-surface-warm p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search customer or product..."
                className="min-h-[36px] w-full rounded border border-border bg-surface pl-8 pr-2.5 text-xs focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredConvs.length === 0 ? (
              <p className="p-6 text-center text-xs text-ink-secondary">
                {convs.length === 0 ? 'No live chat conversations yet.' : 'No matching conversations.'}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {filteredConvs.map((c) => {
                  const initials = c.guestDisplayName.slice(0, 2).toUpperCase();
                  const isActive = c._id === selectedId;
                  return (
                    <li key={c._id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(c._id)}
                        className={`flex w-full items-start gap-3 border-l-2 p-3 text-left transition-colors hover:bg-surface-warm ${
                          isActive
                            ? 'border-l-brand-primary bg-emerald-50'
                            : 'border-l-transparent'
                        }`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-brand-primary text-xs font-bold text-white shadow-sm">
                          {initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-ink-primary">
                              {c.guestDisplayName}
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="text-[10px] text-ink-secondary">
                                {formatShortTime(c.lastMessageAt)}
                              </span>
                              {c.unreadByVendor > 0 && (
                                <span className="rounded bg-brand-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  {formatCompactCount(c.unreadByVendor)}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] font-medium text-brand-primary">
                            {c.productTitleSnapshot}
                          </p>
                          {c.lastMessagePreview && (
                            <p className="mt-0.5 truncate text-xs text-ink-secondary">
                              {c.lastMessagePreview}
                            </p>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Thread */}
        <div className="flex flex-col overflow-hidden md:col-span-8">
          {!activeConv ? (
            <div
              style={CHAT_DOODLE_BG_STYLE}
              className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-ink-secondary"
            >
              <div className="rounded border border-border bg-surface px-6 py-5 text-center shadow-sm">
                <MessageSquare className="mx-auto mb-2 h-8 w-8 text-brand-primary" />
                <p className="font-medium text-ink-primary">Select a customer conversation</p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  View unified customer inquiries and reply in real time.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-warm px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-brand-primary text-xs font-bold text-white">
                    {activeConv.guestDisplayName.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-ink-primary">
                        {activeConv.guestDisplayName}
                      </p>
                      {activeConv.guestContactOptional && (
                        <span className="rounded border border-border bg-surface px-2 py-0.5 text-[11px] text-ink-secondary">
                          {activeConv.guestContactOptional}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-secondary">
                      Latest Product:{' '}
                      <strong className="text-ink-primary">{activeConv.productTitleSnapshot}</strong>
                      {activeConv.vendorId?.businessName
                        ? ` · ${activeConv.vendorId.businessName}`
                        : ''}
                    </p>
                  </div>
                </div>
              </div>

              <div
                style={CHAT_DOODLE_BG_STYLE}
                className="flex-1 space-y-2.5 overflow-y-auto p-4 text-sm"
              >
                {messages.map((m) => {
                  const isStaff = m.senderType !== 'visitor';
                  return (
                    <div
                      key={m.clientMessageId}
                      className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded px-3.5 py-2 shadow-sm ${
                          isStaff
                            ? 'bg-brand-primary text-white'
                            : 'border border-border bg-surface text-ink-primary'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-ink-secondary">
                        <span>
                          {m.senderType} &middot; {formatShortTime(m.createdAt)}
                        </span>
                        {isStaff && m.deliveryState === 'sending' && <span>Sending...</span>}
                        {isStaff &&
                          m.deliveryState !== 'sending' &&
                          m.deliveryState !== 'failed' && (
                            m.readAt ? (
                              <CheckCheck
                                className="h-3.5 w-3.5 text-brand-primary"
                                aria-label="Seen"
                              />
                            ) : (
                              <Check
                                className="h-3.5 w-3.5 text-ink-secondary"
                                aria-label="Sent"
                              />
                            )
                          )}
                        {isStaff && m.deliveryState === 'failed' && (
                          <button
                            type="button"
                            onClick={() => void sendReply(undefined, m.body, m.clientMessageId)}
                            className="inline-flex items-center gap-1 text-danger underline"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            Retry
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {guestTyping && (
                  <div className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs italic text-ink-secondary shadow-sm">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-primary" />
                    Customer is typing...
                  </div>
                )}
                <div ref={endRef} />
              </div>

              <form onSubmit={(e) => void sendReply(e)} className="flex gap-2 border-t border-border bg-surface p-3">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft(val);
                    if (val.trim().length > 0) {
                      if (!isTypingRef.current && socketRef.current?.connected) {
                        socketRef.current.emit('typing:start', { conversationId: selectedId });
                        isTypingRef.current = true;
                      }
                      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                      typingTimeoutRef.current = setTimeout(() => {
                        emitTypingStop(selectedId);
                      }, 2500);
                    } else {
                      emitTypingStop(selectedId);
                    }
                  }}
                  onBlur={() => emitTypingStop(selectedId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                      e.preventDefault();
                      void sendReply(e);
                    }
                  }}
                  placeholder="Write your reply..."
                  className="min-h-[40px] flex-1 rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-secondary disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
