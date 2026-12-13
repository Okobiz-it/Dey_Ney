'use client';

import React from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  PhoneCall,
  RefreshCw,
} from 'lucide-react';
import { LocalChatConversation, LocalChatMessage } from '@/lib/chatDb';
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

export const CHAT_DOODLE_BG_STYLE: React.CSSProperties = {
  backgroundColor: '#E9ECEF',
  backgroundImage: `url("data:image/svg+xml,${CHAT_DOODLE_SVG}")`,
  backgroundRepeat: 'repeat',
  backgroundSize: '140px 140px',
};

interface LiveChatBodyProps {
  selectedConvId: string | null;
  vendorOnline: boolean;
  offlineSent: boolean;
  showCallbackForm: boolean;
  setShowCallbackForm: React.Dispatch<React.SetStateAction<boolean>>;
  offlineName: string;
  setOfflineName: (v: string) => void;
  offlinePhone: string;
  setOfflinePhone: (v: string) => void;
  submitOfflineFallback: (e: React.FormEvent) => Promise<void>;
  loading: boolean;
  messages: LocalChatMessage[];
  activeProductTitle?: string;
  currentConv?: LocalChatConversation;
  vendorTyping: boolean;
  errorMsg: string | null;
  endRef: React.RefObject<HTMLDivElement | null>;
  onRetryMessage: (body: string, clientMessageId: string) => void;
}

export function LiveChatBody({
  selectedConvId,
  vendorOnline,
  offlineSent,
  showCallbackForm,
  setShowCallbackForm,
  offlineName,
  setOfflineName,
  offlinePhone,
  setOfflinePhone,
  submitOfflineFallback,
  loading,
  messages,
  activeProductTitle,
  currentConv,
  vendorTyping,
  errorMsg,
  endRef,
  onRetryMessage,
}: LiveChatBodyProps) {
  const { t } = useLanguage();

  return (
    <>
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
            {(activeProductTitle || currentConv?.productTitleSnapshot) && (
              <div className="rounded border border-border bg-surface px-3 py-2 text-xs text-ink-secondary shadow-sm">
                {t.chat.currentProduct}{' '}
                <strong className="text-ink-primary">
                  {activeProductTitle || currentConv?.productTitleSnapshot}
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
                        <CheckCheck className="h-3.5 w-3.5 text-brand-primary" aria-label="Seen" />
                      ) : (
                        <Check className="h-3.5 w-3.5 text-ink-secondary" aria-label="Sent" />
                      )
                    )}
                    {isVisitor && m.deliveryState === 'failed' && (
                      <button
                        type="button"
                        onClick={() => onRetryMessage(m.body, m.clientMessageId)}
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
    </>
  );
}
