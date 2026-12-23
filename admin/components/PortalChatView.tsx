'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Wifi, WifiOff } from 'lucide-react';
import {
  getStoredAccessToken,
  portalFetch,
  refreshPortalSession,
  SOCKET_BASE_URL,
} from '@/lib/api';
import {
  PortalChatSidebar,
  PortalConversation,
  PortalMessage,
} from './chat/PortalChatSidebar';
import { PortalChatThread } from './chat/PortalChatThread';

export function PortalChatView({ heading }: { heading: string }) {
  const qc = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guestTypingClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const lastTypingEmitRef = useRef(0);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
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
    lastTypingEmitRef.current = 0;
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
    let refreshAttempted = false;
    const socket = io(SOCKET_BASE_URL, {
      withCredentials: true,
      auth: {
        clientType: 'portal',
        token: getStoredAccessToken() || undefined,
      },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      refreshAttempted = false;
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
    socket.on('connect_error', async () => {
      setConnected(false);
      if (refreshAttempted) return;
      refreshAttempted = true;
      const refreshed = await refreshPortalSession().catch(() => false);
      if (refreshed && socketRef.current) {
        socketRef.current.auth = {
          clientType: 'portal',
          token: getStoredAccessToken() || undefined,
        };
        socketRef.current.connect();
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
          }, 5000);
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

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (val.trim().length > 0) {
      const now = Date.now();
      if (
        (!isTypingRef.current || now - lastTypingEmitRef.current >= 1500) &&
        socketRef.current?.connected
      ) {
        socketRef.current.emit('typing:start', { conversationId: selectedId });
        isTypingRef.current = true;
        lastTypingEmitRef.current = now;
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        emitTypingStop(selectedId);
      }, 2500);
    } else {
      emitTypingStop(selectedId);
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

      <div className="grid h-[calc(100dvh-11rem)] min-h-[26rem] overflow-hidden rounded border border-border bg-surface shadow-sm md:h-[calc(100vh-10.5rem)] md:min-h-[32rem] md:grid-cols-12">
        <PortalChatSidebar
          convsCount={convs.length}
          filteredConvs={filteredConvs}
          selectedId={selectedId}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          hiddenOnMobile={mobileShowThread}
          onSelect={(id) => {
            setSelectedId(id);
            setMobileShowThread(true);
          }}
        />

        <PortalChatThread
          activeConv={activeConv}
          messages={messages}
          guestTyping={guestTyping}
          draft={draft}
          endRef={endRef}
          hiddenOnMobile={!mobileShowThread}
          onBackToList={() => setMobileShowThread(false)}
          onDraftChange={handleDraftChange}
          onBlur={() => emitTypingStop(selectedId)}
          onSend={(e) => void sendReply(e)}
          onRetry={(body, cid) => void sendReply(undefined, body, cid)}
        />
      </div>
    </div>
  );
}
