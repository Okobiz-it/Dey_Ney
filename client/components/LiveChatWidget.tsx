'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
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
import { LiveChatBody } from './chat/LiveChatBody';
import {
  LiveChatComposer,
  LiveChatHeader,
  startConversationDeduped,
} from './chat/LiveChatChrome';

export function LiveChatWidget() {
  const { isChatOpen, closeChat, activeChatProduct } = useMarketplaceUi();
  const { lang } = useLanguage();
  const socketRef = useRef<Socket | null>(null);
  const selectedConvIdRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vendorTypingClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const lastTypingEmitRef = useRef(0);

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
    lastTypingEmitRef.current = 0;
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
          }, 5000);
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
          lang,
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
            lang,
          }),
        });
        const confirmed: LocalChatMessage = { ...res.data, deliveryState: 'sent' };
        const autoReplyRaw = (res.meta as { autoReply?: LocalChatMessage } | undefined)?.autoReply;
        const autoReplyMsg: LocalChatMessage | null = autoReplyRaw
          ? { ...autoReplyRaw, deliveryState: 'sent' }
          : null;
        await saveLocalMessages(
          selectedConvId,
          autoReplyMsg ? [confirmed, autoReplyMsg] : [confirmed]
        );
        setMessages((prev) => {
          const updated = prev.map((m) => (m.clientMessageId === clientMessageId ? confirmed : m));
          if (
            autoReplyMsg &&
            !updated.some((m) => m.clientMessageId === autoReplyMsg.clientMessageId)
          ) {
            return [...updated, autoReplyMsg];
          }
          return updated;
        });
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

  return (
    <aside
      aria-label="Live vendor chat"
      className="fixed bottom-0 right-0 z-50 flex h-[min(86dvh,40rem)] w-full flex-col overflow-hidden rounded-t-xl border border-border bg-surface shadow-2xl sm:bottom-[4.75rem] sm:right-5 sm:w-[27rem] sm:rounded-lg lg:bottom-5"
    >
      <LiveChatHeader connected={connected} vendorOnline={vendorOnline} onClose={closeChat} />

      <LiveChatBody
        selectedConvId={selectedConvId}
        vendorOnline={vendorOnline}
        offlineSent={offlineSent}
        showCallbackForm={showCallbackForm}
        setShowCallbackForm={setShowCallbackForm}
        offlineName={offlineName}
        setOfflineName={setOfflineName}
        offlinePhone={offlinePhone}
        setOfflinePhone={setOfflinePhone}
        submitOfflineFallback={submitOfflineFallback}
        loading={loading}
        messages={messages}
        activeProductTitle={activeChatProduct?.title}
        currentConv={currentConv}
        vendorTyping={vendorTyping}
        errorMsg={errorMsg}
        endRef={endRef}
        onRetryMessage={(body, id) => void sendMessage(body, id)}
      />

      {selectedConvId && (
        <LiveChatComposer
          draft={draft}
          vendorOnline={vendorOnline}
          onDraftChange={(val) => {
            setDraft(val);
            if (val.trim().length > 0) {
              const now = Date.now();
              if (
                (!isTypingRef.current || now - lastTypingEmitRef.current >= 1500) &&
                socketRef.current?.connected
              ) {
                socketRef.current.emit('typing:start', { conversationId: selectedConvId });
                isTypingRef.current = true;
                lastTypingEmitRef.current = now;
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
          onSubmit={() => void sendMessage()}
        />
      )}
    </aside>
  );
}
