'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CART_STORAGE_KEY = 'dn_cart_items_v1';

export interface CartItem {
  productId: string;
  slug: string;
  title: string;
  titleBn?: string;
  imageUrl?: string;
  price: number | null;
  originalPrice?: number | null;
  hasDiscount?: boolean;
  priceType: 'fixed' | 'starting' | 'on_request';
  listingType: 'sell' | 'deal' | 'donate';
  quantity: number;
  isOfficial: boolean;
  sellerName: string;
  locationDistrict?: string;
  canOrderOnline?: boolean;
  variantId?: string;
  variantLabel?: string;
  variantColor?: string;
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  hydrated: boolean;
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  removeItem: (productId: string, variantLabel?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantLabel?: string) => void;
  clearCart: () => void;
  hasItem: (productId: string, variantLabel?: string) => boolean;
}

const cartMatch = (item: CartItem, productId: string, variantLabel?: string) =>
  item.productId === productId && (item.variantLabel || '') === (variantLabel || '');

const CartContext = createContext<CartContextValue | null>(null);

function readCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item && typeof item.productId === 'string' && typeof item.slug === 'string')
    );
  } catch {
    return [];
  }
}

function writeCartToStorage(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota or private mode errors
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setItems(readCartFromStorage());
    setHydrated(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) {
        setItems(readCartFromStorage());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persist = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    setItems((prev) => {
      const next = updater(prev);
      writeCartToStorage(next);
      return next;
    });
  }, []);

  const addItem = useCallback(
    (incoming: Omit<CartItem, 'quantity'>, quantity = 1) => {
      const qtyToAdd = Math.max(1, Math.min(99, Math.round(quantity)));
      persist((prev) => {
        const idx = prev.findIndex((i) => cartMatch(i, incoming.productId, incoming.variantLabel));
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            ...incoming,
            quantity: Math.min(99, copy[idx].quantity + qtyToAdd),
          };
          return copy;
        }
        return [{ ...incoming, quantity: qtyToAdd }, ...prev];
      });
    },
    [persist]
  );

  const removeItem = useCallback(
    (productId: string, variantLabel?: string) => {
      persist((prev) => prev.filter((i) => !cartMatch(i, productId, variantLabel)));
    },
    [persist]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number, variantLabel?: string) => {
      const nextQty = Math.max(1, Math.min(99, Math.round(quantity)));
      persist((prev) =>
        prev.map((i) => (cartMatch(i, productId, variantLabel) ? { ...i, quantity: nextQty } : i))
      );
    },
    [persist]
  );

  const clearCart = useCallback(() => {
    persist(() => []);
  }, [persist]);

  const hasItem = useCallback(
    (productId: string, variantLabel?: string) =>
      items.some((i) => cartMatch(i, productId, variantLabel)),
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + (item.quantity || 1), 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      totalCount,
      hydrated,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      hasItem,
    }),
    [items, totalCount, hydrated, addItem, removeItem, updateQuantity, clearCart, hasItem]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
