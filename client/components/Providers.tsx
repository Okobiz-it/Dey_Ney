'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { ProductItem } from '@/types/marketplace';
import { AppLang, LanguageProvider } from '@/lib/i18n';
import { CartProvider } from '@/lib/cartStore';

interface MarketplaceUiContextValue {
  activeChatProduct: ProductItem | null;
  isChatOpen: boolean;
  openChatForProduct: (product?: ProductItem | null) => void;
  closeChat: () => void;
  isPrivacyOpen: boolean;
  openPrivacy: () => void;
  closePrivacy: () => void;
}

const MarketplaceUiContext = createContext<MarketplaceUiContextValue | null>(null);

export function useMarketplaceUi() {
  const ctx = useContext(MarketplaceUiContext);
  if (!ctx) throw new Error('useMarketplaceUi must be used inside Providers');
  return ctx;
}

export function Providers({
  children,
  initialLang = 'bn',
}: {
  children: React.ReactNode;
  initialLang?: AppLang;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            retry: 1,
          },
        },
      })
  );

  const [activeChatProduct, setActiveChatProduct] = useState<ProductItem | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem('bh_chat_open') === '1') {
        setIsChatOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setChatOpenPersisted = (open: boolean) => {
    setIsChatOpen(open);
    try {
      window.sessionStorage.setItem('bh_chat_open', open ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <LanguageProvider initialLang={initialLang}>
          <CartProvider>
          <MarketplaceUiContext.Provider
            value={{
              activeChatProduct,
              isChatOpen,
              openChatForProduct: (product = null) => {
                if (product) setActiveChatProduct(product);
                setChatOpenPersisted(true);
              },
              closeChat: () => setChatOpenPersisted(false),
              isPrivacyOpen,
              openPrivacy: () => setIsPrivacyOpen(true),
              closePrivacy: () => setIsPrivacyOpen(false),
            }}
          >
            {children}
          </MarketplaceUiContext.Provider>
          </CartProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
