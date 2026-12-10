'use client';

import { API_BASE_URL, getStoredVisitorToken, storeVisitorToken } from './api';

export type ClientEventType =
  | 'product_impression'
  | 'product_click'
  | 'product_view'
  | 'product_dwell'
  | 'search'
  | 'filter_applied'
  | 'sort_changed'
  | 'category_view'
  | 'vendor_view'
  | 'contact_click'
  | 'chat_open'
  | 'inquiry_submitted'
  | 'recommendation_impression'
  | 'recommendation_click';

export interface TrackEventInput {
  eventType: ClientEventType;
  productId?: string;
  categoryId?: string;
  vendorId?: string;
  searchQuery?: string;
  sourceSection?: string;
  dwellMs?: number;
  isBounce?: boolean;
  metadata?: Record<string, string | number | boolean>;
}

interface QueuedEvent extends TrackEventInput {
  eventId: string;
  sessionId: string;
}

const SESSION_KEY = 'bh_session_id';
const SEARCH_HISTORY_KEY = 'bh_recent_searches';

function getSessionId(): string {
  if (typeof window === 'undefined') return 'ssr';
  let sid = window.sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

export function getLocalSearchHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(SEARCH_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function pushLocalSearchHistory(query: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = query.trim();
  if (trimmed.length < 2) return;
  const current = getLocalSearchHistory().filter((q) => q.toLowerCase() !== trimmed.toLowerCase());
  window.sessionStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify([trimmed, ...current].slice(0, 8)));
}

let queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const sentDedupe = new Set<string>();

export async function flushBehaviorEvents(useKeepAlive = false): Promise<void> {
  if (typeof window === 'undefined' || queue.length === 0) return;
  const batch = queue.splice(0, 40);
  try {
    const visitorToken = getStoredVisitorToken();
    const res = await fetch(`${API_BASE_URL}/events/batch`, {
      method: 'POST',
      credentials: 'include',
      keepalive: useKeepAlive,
      headers: {
        'Content-Type': 'application/json',
        ...(visitorToken ? { 'X-Visitor-Token': visitorToken } : {}),
      },
      body: JSON.stringify({ events: batch }),
    });
    const serverVisitorToken = res.headers.get('x-visitor-token');
    if (serverVisitorToken) {
      storeVisitorToken(serverVisitorToken);
    }
  } catch {
    // Drop silently on network failure so tracking never breaks UX
  }
}

export function trackEvent(input: TrackEventInput, dedupeKey?: string): void {
  if (typeof window === 'undefined') return;
  if (dedupeKey) {
    if (sentDedupe.has(dedupeKey)) return;
    sentDedupe.add(dedupeKey);
  }

  const eventId = `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  queue.push({
    ...input,
    eventId,
    sessionId: getSessionId(),
  });

  if (queue.length >= 10) {
    void flushBehaviorEvents(false);
    return;
  }

  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      void flushBehaviorEvents(false);
    }, 1500);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void flushBehaviorEvents(true);
  });
}
