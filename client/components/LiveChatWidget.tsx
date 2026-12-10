'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Send,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { apiFetch, getStoredVisitorToken, SOCKET_BASE_URL } from '@/lib/api';
import {
  getLocalConversations,
  getLocalMessages,
  LocalChatConversation,
  LocalChatMessage,
  mergeChatMessages,
  pruneExpiredChatData,
  saveLocalConversations,
  saveLocalMessages,
} from '@/lib/chatDb';
import { useMarketplaceUi } from './Providers';
import { useLanguage } from '@/lib/i18n';

const CHAT_DOODLE_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140" fill="none">
    <path d="M18 24h22a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H26l-6 5v-5h-2a4 4 0 0 1-4-4V28a4 4 0 0 1 4-4Z" stroke="#212529" stroke-opacity="0.06" stroke-width="1.4"/>
    <path d="M96 20h14l2 14H94l2-14Zm3 0a4 4 0 0 1 8 0" stroke="#495057" stroke-opacity="0.08" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M30 88l8-8 9 9-8 8-9-9Z" stroke="#212529" stroke-opacity="0.055" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="35" cy="87" r="1.4" fill="#212529" fill-opacity="0.07"/>
    <path d="M94 82h20a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-3v5l-6-5H94a4 4 0 0 1-4-4V86a4 4 0 0 1 4-4Z" stroke="#212529" stroke-opacity="0.06" stroke-width="1.4"/>
    <path d="M68 54l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7L68 54Z" stroke="#495057" stroke-opacity="0.08" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M18 118c4-4 10-4 14 0m90-54c3-3 7-3 10 0" stroke="#212529" stroke-opacity="0.055" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`
);

const CHAT_DOODLE_BG_STYLE: React.CSSProperties = {
  backgroundColor: '#E9ECEF',
  backgroundImage: `url("data:image/svg+xml,${CHAT_DOODLE_SVG}")`,
  backgroundRepeat: 'repeat',
  backgroundSize: '140px 140px',
};

const startInFlight = new Map<
  string,
  Promise<{ data: { conversation: LocalChatConversation; vendorOnline: boolean } }>
>();

function startConversationDeduped(productId: string) {
  const existing = startInFlight.get(productId);
  if (existing) return existing;
  const promise = apiFetch<{
    conversation: LocalChatConversation;
    vendorOnline: boolean;
  }>('/conversations/start', {
    method: 'POST',
    body: JSON.stringify({ productId }),
  }).finally(() => {
    startInFlight.delete(productId);
  });
  startInFlight.set(productId, promise);
  return promise;
}

export function LiveChatWidget() {
  const { isChatOpen, closeChat, activeChatProduct } = useMarketplaceUi();
  const { t } = useLanguage();
  const socketRef = useRef<Socket | null>(null);
  const selectedConvIdRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vendorTypingClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const [connected, setConnected] = useState(false);
  const [readyForSocket, setReadyForSocket] = useState(false);
  const [conversations, setConversations] = useState<LocalChatConversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalChatMessage[]>([]);
  const [vendorOnline, setVendorOnline] = useState<boolean>(false);
  const [vendorTyping, setVendorTyping] = useState<boolean>(false);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showCallbackForm, setShowCallbackForm] = useState(false);
  const [offlineName, setOfflineName] = useState('');
  const [offlinePhone, setOfflinePhone] = useState('');
  const [offlineSent, setOfflineSent] = useState(false);

  const emitTypingStop = (convId?: string | null) => {
    const targetId = convId ?? selectedConvIdRef.current;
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
    selectedConvIdRef.current = selectedConvId;
    setVendorTyping(false);
  }, [selectedConvId]);

  useEffect(() => {
    if (!isChatOpen) return;
    const timer = setInterval(() => {
      void pruneExpiredChatData();
    }, 60_000);
    return () => clearInterval(timer);
  }, [isChatOpen]);

  // 1. Hydrate from browser local DB immediately, then sync/start with server
  useEffect(() => {
    if (!isChatOpen) {
      setReadyForSocket(false);
      setVendorTyping(false);
      return;
    }
    setErrorMsg(null);
    setOfflineSent(false);
    setShowCallbackForm(false);

    let cancelled = false;

    const bootstrapChat = async () => {
      setLoading(true);
      try {
        const cachedConvs = await getLocalConversations();
        if (cancelled) return;
        if (cachedConvs.length > 0) {
          setConversations(cachedConvs);
          if (!activeChatProduct && !selectedConvIdRef.current) {
            setSelectedConvId(cachedConvs[0]._id);
            const cachedMsgs = await getLocalMessages(cachedConvs[0]._id);
            if (!cancelled) setMessages(cachedMsgs);
          }
        }

        let targetId: string | null = null;
        if (activeChatProduct) {
          const started = await startConversationDeduped(activeChatProduct._id);
          if (cancelled) return;
          targetId = started.data.conversation._id;
          setSelectedConvId(targetId);
          setVendorOnline(started.data.vendorOnline);
          await saveLocalConversations([started.data.conversation]);
        }

        const list = await apiFetch<LocalChatConversation[]>('/conversations/guest', {
          cache: 'no-store',
        });
        if (cancelled) return;
        setConversations(list.data);
        await saveLocalConversations(list.data);

        if (list.data.length > 0) {
          // Always anchor to the server's canonical conversation ID so reloads stay in one session
          const canonicalId = targetId || list.data[0]._id;
          setSelectedConvId(canonicalId);
        }
        setReadyForSocket(true);
      } catch (err) {
        if (!cancelled) setErrorMsg((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void bootstrapChat();
    return () => {
      cancelled = true;
    };
  }, [isChatOpen, activeChatProduct]);

  // 2. Connect Socket.IO once bh_vid cookie is ready
  useEffect(() => {
    if (!isChatOpen || !readyForSocket) return;

    const visitorToken = getStoredVisitorToken();
    const socket = io(SOCKET_BASE_URL, {
      withCredentials: true,
      auth: {
        clientType: 'guest',
        ...(visitorToken ? { visitorToken } : {}),
      },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 8,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const cid = selectedConvIdRef.current;
      if (cid) {
        socket.emit('conversation:join', { conversationId: cid }, (ack: any) => {
          if (ack?.ok) setVendorOnline(Boolean(ack.vendorOnline));
        });
        void apiFetch<{
          conversation: LocalChatConversation;
          messages: LocalChatMessage[];
          vendorOnline?: boolean;
        }>(`/conversations/guest/${cid}/messages`, { cache: 'no-store' })
          .then(async (res) => {
            if (String(selectedConvIdRef.current) !== cid) return;
            if (typeof res.data.vendorOnline === 'boolean') {
              setVendorOnline(res.data.vendorOnline);
            }
            const localMsgs = await getLocalMessages(cid);
            const merged = mergeChatMessages(localMsgs, res.data.messages);
            setMessages(merged);
            await saveLocalMessages(cid, merged);
          })
          .catch(() => undefined);
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setVendorTyping(false);
    });
    socket.on('connect_error', () => setConnected(false));

    socket.on('message:new', (incoming: LocalChatMessage & { conversationId: string }) => {
      if (incoming.senderType !== 'visitor') {
        setVendorTyping(false);
        if (vendorTypingClearRef.current) {
          clearTimeout(vendorTypingClearRef.current);
          vendorTypingClearRef.current = null;
        }
      }
      void saveLocalMessages(String(incoming.conversationId), [
        { ...incoming, deliveryState: 'sent' },
      ]);
      if (String(incoming.conversationId) === String(selectedConvIdRef.current)) {
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.clientMessageId === incoming.clientMessageId);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = { ...incoming, deliveryState: 'sent' };
            return copy;
          }
          return [...prev, { ...incoming, deliveryState: 'sent' }];
        });
        if (incoming.senderType !== 'visitor') {
          socket.emit('conversation:mark_read', { conversationId: String(incoming.conversationId) });
        }
      }
    });

    socket.on(
      'messages:read',
      (data: { conversationId: string; readerType: 'visitor' | 'admin'; readAt: string }) => {
        if (
          data.readerType === 'admin' &&
          String(data.conversationId) === String(selectedConvIdRef.current)
        ) {
          setMessages((prev) => {
            const next = prev.map((m) =>
              m.senderType === 'visitor' && !m.readAt ? { ...m, readAt: data.readAt } : m
            );
            void saveLocalMessages(String(data.conversationId), next);
            return next;
          });
        }
      }
    );

    socket.on('typing:update', (data: { conversationId: string; senderType: string; isTyping: boolean }) => {
      if (String(data.conversationId) === String(selectedConvIdRef.current) && data.senderType !== 'visitor') {
        if (vendorTypingClearRef.current) {
          clearTimeout(vendorTypingClearRef.current);
          vendorTypingClearRef.current = null;
        }
        if (data.isTyping) {
          setVendorTyping(true);
          vendorTypingClearRef.current = setTimeout(() => {
            setVendorTyping(false);
          }, 4000);
        } else {
          setVendorTyping(false);
        }
      }
    });

    socket.on('vendor:presence', (data: { vendorId?: string; online: boolean }) => {
      if (!data.vendorId || data.vendorId === 'admin') {
        setVendorOnline(Boolean(data.online));
      }
    });

    return () => {
      emitTypingStop();
      if (vendorTypingClearRef.current) {
        clearTimeout(vendorTypingClearRef.current);
        vendorTypingClearRef.current = null;
      }
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
      setVendorTyping(false);
    };
  }, [isChatOpen, readyForSocket]);

  // 3. Load from local DB first, then sync messages from server when selectedConvId changes
  useEffect(() => {
    if (!isChatOpen || !selectedConvId) return;

    let cancelled = false;
    const syncMessages = async () => {
      const localMsgs = await getLocalMessages(selectedConvId);
      if (!cancelled && localMsgs.length > 0) {
        setMessages(localMsgs);
      }
      try {
        const res = await apiFetch<{
          conversation: LocalChatConversation;
          messages: LocalChatMessage[];
          vendorOnline?: boolean;
        }>(`/conversations/guest/${selectedConvId}/messages`, {
          cache: 'no-store',
        });
        if (cancelled) return;
        if (typeof res.data.vendorOnline === 'boolean') {
          setVendorOnline(res.data.vendorOnline);
        }
        const merged = mergeChatMessages(localMsgs, res.data.messages);
        setMessages(merged);
        await saveLocalMessages(selectedConvId, merged);
        if (socketRef.current?.connected) {
          socketRef.current.emit('conversation:join', { conversationId: selectedConvId }, (ack: any) => {
            if (ack?.ok) setVendorOnline(Boolean(ack.vendorOnline));
          });
        }
      } catch (err) {
        if (!cancelled && localMsgs.length === 0) {
          setErrorMsg((err as Error).message);
        }
      }
    };

    void syncMessages();
    return () => {
      cancelled = true;
    };
  }, [isChatOpen, selectedConvId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, vendorTyping]);

  const sendMessage = async (textToSend?: string, retryId?: string) => {
    const body = (textToSend ?? draft).trim();
    if (!body || !selectedConvId) return;

    emitTypingStop(selectedConvId);

    const clientMessageId =
      retryId || `cli-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    if (!retryId) setDraft('');

    const optimistic: LocalChatMessage = {
      conversationId: selectedConvId,
      clientMessageId,
      senderType: 'visitor',
      body,
      productId: activeChatProduct?._id || null,
      productTitle: activeChatProduct?.title,
      createdAt: new Date().toISOString(),
      deliveryState: 'sending',
    };

    setMessages((prev) => {
      const existingIdx = prev.findIndex((m) => m.clientMessageId === clientMessageId);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = optimistic;
        return copy;
      }
      return [...prev, optimistic];
    });
    await saveLocalMessages(selectedConvId, [optimistic]);

    const socket = socketRef.current;
    if (socket && socket.connected) {
      socket.emit(
        'message:send',
        {
          conversationId: selectedConvId,
          clientMessageId,
          body,
          productId: activeChatProduct?._id,
          productTitle: activeChatProduct?.title,
        },
        async (ack: { ok: boolean; message?: LocalChatMessage }) => {
          setMessages((prev) => {
            const next = prev.map((m) => {
              if (m.clientMessageId !== clientMessageId) return m;
              const merged = ack?.message
                ? { ...ack.message, readAt: ack.message.readAt || m.readAt, deliveryState: ack.ok ? 'sent' : 'failed' }
                : { ...optimistic, readAt: m.readAt, deliveryState: ack?.ok ? 'sent' : 'failed' };
              return merged as LocalChatMessage;
            });
            const updatedMsg = next.find((m) => m.clientMessageId === clientMessageId);
            if (updatedMsg) void saveLocalMessages(selectedConvId, [updatedMsg]);
            return next;
          });
        }
      );
    } else {
      try {
        const res = await apiFetch<LocalChatMessage>(`/conversations/guest/${selectedConvId}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            clientMessageId,
            body,
            productId: activeChatProduct?._id,
            productTitle: activeChatProduct?.title,
          }),
        });
        const confirmed: LocalChatMessage = { ...res.data, deliveryState: 'sent' };
        await saveLocalMessages(selectedConvId, [confirmed]);
        setMessages((prev) =>
          prev.map((m) => (m.clientMessageId === clientMessageId ? confirmed : m))
        );
      } catch {
        const failed: LocalChatMessage = { ...optimistic, deliveryState: 'failed' };
        await saveLocalMessages(selectedConvId, [failed]);
        setMessages((prev) =>
          prev.map((m) => (m.clientMessageId === clientMessageId ? failed : m))
        );
      }
    }
  };

  const submitOfflineFallback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatProduct && !selectedConvId) return;
    const targetConv = conversations.find((c) => c._id === selectedConvId);
    const productId =
      activeChatProduct?._id ||
      (typeof targetConv?.productId === 'object' ? targetConv.productId._id : targetConv?.productId);
    if (!productId) return;

    try {
      await apiFetch('/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          customerName: offlineName,
          customerPhone: offlinePhone,
          message: draft.trim() || 'Please contact me regarding this product.',
          source: 'offline_chat_fallback',
        }),
      });
      setOfflineSent(true);
      setShowCallbackForm(false);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  if (!isChatOpen) {
    return null;
  }

  const currentConv = conversations.find((c) => c._id === selectedConvId);
  const sellerLabel = t.chat.title;

  return (
    <aside
      aria-label="Live vendor chat"
      className="fixed bottom-0 right-0 z-50 flex h-[min(86vh,40rem)] w-full flex-col overflow-hidden rounded border border-border bg-surface shadow-2xl sm:bottom-5 sm:right-5 sm:w-[27rem]"
    >
      {/* Header */}
      <div className="hero-canvas flex items-center justify-between px-4 py-3 text-[#F8F9FA]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 shrink-0 text-[#CED4DA]" aria-hidden="true" />
            <h2 className="truncate text-sm font-bold">{sellerLabel}</h2>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#CED4DA]">
            <span className="inline-flex items-center gap-1">
              {connected ? (
                <Wifi className="h-3 w-3 text-[#F8F9FA]" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3 w-3" aria-hidden="true" />
              )}
              {vendorOnline ? t.chat.adminOnline : t.chat.adminOffline}
            </span>
            <span className="inline-flex items-center gap-1 text-[#ADB5BD]">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {t.chat.autoClear}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={closeChat}
          aria-label="Close live chat"
          className="rounded p-1.5 text-[#CED4DA] transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Offline non-blocking notice */}
      {selectedConvId && !vendorOnline && (
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-warm px-3.5 py-2 text-[11px] text-ink-primary">
          <span>{t.chat.offlineNotice}</span>
          {!offlineSent && (
            <button
              type="button"
              onClick={() => setShowCallbackForm((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-[#ADB5BD] bg-surface px-2 py-0.5 font-semibold text-ink-primary hover:bg-background"
            >
              <PhoneCall className="h-3 w-3" aria-hidden="true" />
              {showCallbackForm ? t.chat.hide : t.chat.callback}
            </button>
          )}
        </div>
      )}

      {/* Optional Callback Form */}
      {selectedConvId && showCallbackForm && !offlineSent && (
        <form
          onSubmit={submitOfflineFallback}
          className="space-y-2 border-b border-border bg-surface-warm p-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder={t.chat.yourName}
              value={offlineName}
              onChange={(e) => setOfflineName(e.target.value)}
              className="rounded border border-border bg-surface px-2.5 py-1.5 text-xs"
            />
            <input
              type="tel"
              required
              placeholder="017XXXXXXXX"
              value={offlinePhone}
              onChange={(e) => setOfflinePhone(e.target.value)}
              className="rounded border border-border bg-surface px-2.5 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded bg-accent px-3 py-1.5 font-semibold text-white hover:opacity-95"
          >
            {t.chat.requestCallbackBtn}
          </button>
        </form>
      )}

      {offlineSent && (
        <div className="border-b border-border bg-surface-warm px-3.5 py-2 text-xs font-medium text-ink-primary">
          {t.chat.callbackSaved}
        </div>
      )}

      {/* Messages Area with subtle WhatsApp-style SVG doodle background */}
      <div
        style={CHAT_DOODLE_BG_STYLE}
        className="flex-1 space-y-2.5 overflow-y-auto px-4 pt-4 pb-5 text-sm"
      >
        {loading && messages.length === 0 ? (
          <p className="rounded border border-border bg-surface/90 py-8 text-center text-xs text-ink-secondary">
            {t.chat.loadingConv}
          </p>
        ) : !selectedConvId ? (
          <div className="rounded border border-border bg-surface p-6 text-center text-xs text-ink-secondary shadow-sm">
            {t.chat.clickChatHint}
          </div>
        ) : (
          <>
            {(activeChatProduct?.title || currentConv?.productTitleSnapshot) && (
              <div className="rounded border border-border bg-surface px-3 py-2 text-xs text-ink-secondary shadow-sm">
                {t.chat.currentProduct}{' '}
                <strong className="text-ink-primary">
                  {activeChatProduct?.title || currentConv?.productTitleSnapshot}
                </strong>
              </div>
            )}

            {messages.length === 0 && (
              <p className="rounded border border-border bg-surface px-3 py-5 text-center text-xs text-ink-secondary shadow-sm">
                {t.chat.sayHello}
              </p>
            )}

            {messages.map((m) => {
              const isVisitor = m.senderType === 'visitor';
              return (
                <div
                  key={m.clientMessageId}
                  className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded px-3.5 py-2 text-sm shadow-sm ${
                      isVisitor
                        ? 'bg-brand-primary text-white'
                        : 'border border-border bg-surface text-ink-primary'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[10px] text-ink-secondary">
                    <span>
                      {new Date(m.createdAt).toLocaleTimeString('en-BD', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {isVisitor && m.deliveryState === 'sending' && <span>{t.chat.sending}</span>}
                    {isVisitor && m.deliveryState !== 'sending' && m.deliveryState !== 'failed' && (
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
                    {isVisitor && m.deliveryState === 'failed' && (
                      <button
                        type="button"
                        onClick={() => sendMessage(m.body, m.clientMessageId)}
                        className="inline-flex items-center gap-1 text-danger underline"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        {t.chat.retry}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {vendorTyping && (
              <div className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs italic text-ink-secondary shadow-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-primary" />
                {t.chat.typing}
              </div>
            )}
            <div ref={endRef} />
          </>
        )}

        {errorMsg && (
          <div className="flex items-center gap-1.5 rounded bg-rose-50 p-2.5 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Composer */}
      {selectedConvId && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="flex items-center gap-2 border-t border-border bg-surface p-3"
        >
          <label htmlFor="live-chat-input" className="visually-hidden">
            Type your message
          </label>
          <input
            id="live-chat-input"
            type="text"
            value={draft}
            onChange={(e) => {
              const val = e.target.value;
              setDraft(val);
              if (val.trim().length > 0) {
                if (!isTypingRef.current && socketRef.current?.connected) {
                  socketRef.current.emit('typing:start', { conversationId: selectedConvId });
                  isTypingRef.current = true;
                }
                if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                typingTimeoutRef.current = setTimeout(() => {
                  emitTypingStop(selectedConvId);
                }, 2500);
              } else {
                emitTypingStop(selectedConvId);
              }
            }}
            onBlur={() => emitTypingStop(selectedConvId)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={
              vendorOnline ? t.chat.placeholderOnline : t.chat.placeholderOffline
            }
            className="min-h-[40px] flex-1 rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded bg-brand-primary text-white transition-colors hover:bg-brand-secondary disabled:opacity-40"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </aside>
  );
}
