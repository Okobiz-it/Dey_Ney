'use client';

export const CHAT_TTL_MS = 24 * 60 * 60 * 1000;

export interface LocalChatConversation {
  _id: string;
  productId: { _id: string; title: string; slug: string } | string;
  productTitleSnapshot: string;
  vendorId?: { _id: string; businessName: string } | null;
  ownershipType: 'vendor' | 'admin';
  lastMessagePreview?: string;
  lastMessageAt?: string;
  unreadByVisitor: number;
  expiresAt?: number;
}

export interface LocalChatMessage {
  _id?: string;
  conversationId?: string;
  clientMessageId: string;
  senderType: 'visitor' | 'vendor' | 'admin' | 'system';
  body: string;
  productId?: string | null;
  productTitle?: string;
  createdAt: string;
  readAt?: string | null;
  deliveryState?: 'sending' | 'sent' | 'failed';
  expiresAt?: number;
}

const DB_NAME = 'bongohaat_chat_db';
const DB_VERSION = 1;
const STORE_CONVS = 'conversations';
const STORE_MSGS = 'messages';
const LS_CONVS_KEY = 'bh_chat_convs_v1';
const LS_MSGS_KEY = 'bh_chat_msgs_v1';

function toEpochMs(val?: number | string | Date | null): number | null {
  if (val === undefined || val === null) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

function computeExpiry(timestampIso?: string | number | Date): number {
  const base = toEpochMs(timestampIso) ?? Date.now();
  return base + CHAT_TTL_MS;
}

function isNotExpired(expiresAt?: number | string | Date, createdAt?: string): boolean {
  const exp = toEpochMs(expiresAt) ?? computeExpiry(createdAt);
  return exp > Date.now();
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CONVS)) {
          db.createObjectStore(STORE_CONVS, { keyPath: '_id' });
        }
        if (!db.objectStoreNames.contains(STORE_MSGS)) {
          const msgStore = db.createObjectStore(STORE_MSGS, { keyPath: 'clientMessageId' });
          msgStore.createIndex('by_conversation', 'conversationId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function lsRead<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function lsWrite<T>(key: string, data: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export async function pruneExpiredChatData(): Promise<void> {
  const now = Date.now();
  const db = await openDb();
  if (!db) {
    const convs = lsRead<LocalChatConversation>(LS_CONVS_KEY).filter((c) =>
      isNotExpired(c.expiresAt, c.lastMessageAt)
    );
    const msgs = lsRead<LocalChatMessage>(LS_MSGS_KEY).filter((m) =>
      isNotExpired(m.expiresAt, m.createdAt)
    );
    lsWrite(LS_CONVS_KEY, convs);
    lsWrite(LS_MSGS_KEY, msgs);
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_CONVS, STORE_MSGS], 'readwrite');
      const convStore = tx.objectStore(STORE_CONVS);
      const msgStore = tx.objectStore(STORE_MSGS);

      const convReq = convStore.openCursor();
      convReq.onsuccess = () => {
        const cursor = convReq.result;
        if (cursor) {
          const val = cursor.value as LocalChatConversation;
          if ((val.expiresAt ?? computeExpiry(val.lastMessageAt)) <= now) {
            cursor.delete();
          }
          cursor.continue();
        }
      };

      const msgReq = msgStore.openCursor();
      msgReq.onsuccess = () => {
        const cursor = msgReq.result;
        if (cursor) {
          const val = cursor.value as LocalChatMessage;
          if ((val.expiresAt ?? computeExpiry(val.createdAt)) <= now) {
            cursor.delete();
          }
          cursor.continue();
        }
      };

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function getLocalConversations(): Promise<LocalChatConversation[]> {
  await pruneExpiredChatData();
  const db = await openDb();
  if (!db) {
    return lsRead<LocalChatConversation>(LS_CONVS_KEY)
      .filter((c) => isNotExpired(c.expiresAt, c.lastMessageAt))
      .sort(
        (a, b) =>
          new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime()
      );
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CONVS, 'readonly');
      const req = tx.objectStore(STORE_CONVS).getAll();
      req.onsuccess = () => {
        const rows = ((req.result || []) as LocalChatConversation[])
          .filter((c) => isNotExpired(c.expiresAt, c.lastMessageAt))
          .sort(
            (a, b) =>
              new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime()
          );
        db.close();
        resolve(rows);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveLocalConversations(convs: LocalChatConversation[]): Promise<void> {
  const enriched = convs.map((c) => ({
    ...c,
    expiresAt: toEpochMs(c.expiresAt) ?? computeExpiry(c.lastMessageAt),
  }));
  const db = await openDb();
  if (!db) {
    const existing = lsRead<LocalChatConversation>(LS_CONVS_KEY);
    const map = new Map(existing.map((c) => [c._id, c]));
    for (const c of enriched) map.set(c._id, c);
    lsWrite(
      LS_CONVS_KEY,
      Array.from(map.values()).filter((c) => isNotExpired(c.expiresAt, c.lastMessageAt))
    );
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_CONVS, 'readwrite');
      const store = tx.objectStore(STORE_CONVS);
      for (const c of enriched) {
        store.put(c);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function getLocalMessages(conversationId: string): Promise<LocalChatMessage[]> {
  await pruneExpiredChatData();
  const db = await openDb();
  if (!db) {
    return lsRead<LocalChatMessage>(LS_MSGS_KEY)
      .filter((m) => m.conversationId === conversationId && isNotExpired(m.expiresAt, m.createdAt))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MSGS, 'readonly');
      const idx = tx.objectStore(STORE_MSGS).index('by_conversation');
      const req = idx.getAll(conversationId);
      req.onsuccess = () => {
        const rows = ((req.result || []) as LocalChatMessage[])
          .filter((m) => isNotExpired(m.expiresAt, m.createdAt))
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        db.close();
        resolve(rows);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveLocalMessages(
  conversationId: string,
  msgs: LocalChatMessage[]
): Promise<void> {
  const enriched = msgs.map((m) => ({
    ...m,
    conversationId,
    expiresAt: toEpochMs(m.expiresAt) ?? computeExpiry(m.createdAt),
  }));
  const db = await openDb();
  if (!db) {
    const existing = lsRead<LocalChatMessage>(LS_MSGS_KEY);
    const map = new Map(existing.map((m) => [m.clientMessageId, m]));
    for (const m of enriched) map.set(m.clientMessageId, m);
    lsWrite(
      LS_MSGS_KEY,
      Array.from(map.values()).filter((m) => isNotExpired(m.expiresAt, m.createdAt))
    );
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_MSGS, 'readwrite');
      const store = tx.objectStore(STORE_MSGS);
      for (const m of enriched) {
        store.put(m);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function mergeChatMessages(
  localMsgs: LocalChatMessage[],
  remoteMsgs: LocalChatMessage[]
): LocalChatMessage[] {
  const map = new Map<string, LocalChatMessage>();
  for (const m of localMsgs) {
    if (isNotExpired(m.expiresAt, m.createdAt)) {
      map.set(m.clientMessageId, {
        ...m,
        expiresAt: toEpochMs(m.expiresAt) ?? computeExpiry(m.createdAt),
      });
    }
  }
  for (const m of remoteMsgs) {
    if (isNotExpired(m.expiresAt, m.createdAt)) {
      map.set(m.clientMessageId, {
        ...m,
        expiresAt: toEpochMs(m.expiresAt) ?? computeExpiry(m.createdAt),
        deliveryState: 'sent',
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}
