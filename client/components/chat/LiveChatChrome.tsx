'use client';

import React from 'react';
import { Clock, MessageSquare, Send, Wifi, WifiOff, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { LocalChatConversation } from '@/lib/chatDb';
import { useLanguage } from '@/lib/i18n';

const startInFlight = new Map<
  string,
  Promise<{ data: { conversation: LocalChatConversation; vendorOnline: boolean } }>
>();

export function startConversationDeduped(productId: string) {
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

export function LiveChatHeader({
  connected,
  vendorOnline,
  onClose,
}: {
  connected: boolean;
  vendorOnline: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();

  return (
    <div className="hero-canvas flex items-center justify-between px-4 py-3 text-[#F8F9FA]">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 shrink-0 text-[#CED4DA]" aria-hidden="true" />
          <h2 className="truncate text-sm font-bold">{t.chat.title}</h2>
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
        onClick={onClose}
        aria-label="Close live chat"
        className="rounded p-1.5 text-[#CED4DA] transition-colors hover:bg-white/15 hover:text-white"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function LiveChatComposer({
  draft,
  vendorOnline,
  onDraftChange,
  onBlur,
  onSubmit,
}: {
  draft: string;
  vendorOnline: boolean;
  onDraftChange: (val: string) => void;
  onBlur: () => void;
  onSubmit: () => void;
}) {
  const { t } = useLanguage();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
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
        onChange={(e) => onDraftChange(e.target.value)}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={vendorOnline ? t.chat.placeholderOnline : t.chat.placeholderOffline}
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
  );
}
