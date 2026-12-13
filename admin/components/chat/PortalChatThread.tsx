'use client';

import { ArrowLeft, Check, CheckCheck, MessageSquare, RefreshCw, Send } from 'lucide-react';
import {
  CHAT_DOODLE_BG_STYLE,
  formatShortTime,
  PortalConversation,
  PortalMessage,
} from './PortalChatSidebar';

export function PortalChatThread({
  activeConv,
  messages,
  guestTyping,
  draft,
  endRef,
  onDraftChange,
  onBlur,
  onSend,
  onRetry,
  hiddenOnMobile = false,
  onBackToList,
}: {
  activeConv?: PortalConversation;
  messages: PortalMessage[];
  guestTyping: boolean;
  draft: string;
  endRef: React.RefObject<HTMLDivElement | null>;
  onDraftChange: (val: string) => void;
  onBlur: () => void;
  onSend: (e?: React.FormEvent) => void;
  onRetry: (body: string, clientMessageId: string) => void;
  hiddenOnMobile?: boolean;
  onBackToList?: () => void;
}) {
  return (
    <div
      className={`${
        hiddenOnMobile ? 'hidden md:flex' : 'flex'
      } flex-col overflow-hidden md:col-span-7 lg:col-span-8`}
    >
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-warm px-3 py-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              {onBackToList && (
                <button
                  type="button"
                  onClick={onBackToList}
                  aria-label="Back to conversations"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border bg-surface text-ink-primary md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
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
                  {activeConv.vendorId?.businessName ? ` · ${activeConv.vendorId.businessName}` : ''}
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
                      m.deliveryState !== 'failed' &&
                      (m.readAt ? (
                        <CheckCheck className="h-3.5 w-3.5 text-brand-primary" aria-label="Seen" />
                      ) : (
                        <Check className="h-3.5 w-3.5 text-ink-secondary" aria-label="Sent" />
                      ))}
                    {isStaff && m.deliveryState === 'failed' && (
                      <button
                        type="button"
                        onClick={() => onRetry(m.body, m.clientMessageId)}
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

          <form onSubmit={onSend} className="flex gap-2 border-t border-border bg-surface p-3">
            <input
              type="text"
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onBlur={onBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                  e.preventDefault();
                  onSend(e);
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
  );
}
