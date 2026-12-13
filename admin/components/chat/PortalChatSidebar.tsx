'use client';

import { Search } from 'lucide-react';
import { formatCompactCount } from '@/lib/api';

export interface PortalConversation {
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

export interface PortalMessage {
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

export const CHAT_DOODLE_BG_STYLE: React.CSSProperties = {
  backgroundColor: '#F3EFE6',
  backgroundImage: `url("data:image/svg+xml,${CHAT_DOODLE_SVG}")`,
  backgroundRepeat: 'repeat',
  backgroundSize: '148px 148px',
};

export function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-BD', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function PortalChatSidebar({
  convsCount,
  filteredConvs,
  selectedId,
  searchTerm,
  setSearchTerm,
  onSelect,
  hiddenOnMobile = false,
}: {
  convsCount: number;
  filteredConvs: PortalConversation[];
  selectedId: string | null;
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  onSelect: (id: string) => void;
  hiddenOnMobile?: boolean;
}) {
  return (
    <aside
      className={`${
        hiddenOnMobile ? 'hidden md:flex' : 'flex'
      } flex-col overflow-hidden border-b border-border bg-surface md:col-span-5 md:border-b-0 md:border-r lg:col-span-4`}
    >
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
            {convsCount === 0 ? 'No live chat conversations yet.' : 'No matching conversations.'}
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
                    onClick={() => onSelect(c._id)}
                    className={`flex w-full items-start gap-3 border-l-2 p-3 text-left transition-colors hover:bg-surface-warm ${
                      isActive ? 'border-l-brand-primary bg-emerald-50' : 'border-l-transparent'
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
  );
}
