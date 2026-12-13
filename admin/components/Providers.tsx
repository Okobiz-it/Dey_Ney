'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { clearPortalTokens, getStoredRefreshToken, portalFetch } from '@/lib/api';
import { AdminRealtimeNotifier } from './AdminRealtimeNotifier';

export interface PortalUser {
  _id?: string;
  id?: string;
  email: string;
  name: string;
  role: 'vendor' | 'admin' | 'super_admin' | 'support_staff';
  status: string;
  emailVerified: boolean;
}

export interface PortalVendor {
  _id: string;
  businessName: string;
  slug: string;
  status: 'pending' | 'active' | 'suspended' | 'rejected';
  district: string;
  logoUrl?: string;
  rejectionReason?: string;
}

interface AuthContextValue {
  user: PortalUser | null;
  vendor: PortalVendor | null;
  loading: boolean;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function usePortalAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('usePortalAuth must be used inside Providers');
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 20 * 1000, retry: 1 },
        },
      })
  );

  const [user, setUser] = useState<PortalUser | null>(null);
  const [vendor, setVendor] = useState<PortalVendor | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = async () => {
    try {
      const res = await portalFetch<{ user: PortalUser; vendor: PortalVendor | null }>('/auth/me');
      setUser(res.data.user);
      setVendor(res.data.vendor);
    } catch {
      setUser(null);
      setVendor(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshSession();
  }, []);

  const logout = async () => {
    const refreshToken = getStoredRefreshToken();
    try {
      await portalFetch('/auth/logout', {
        method: 'POST',
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
    } finally {
      clearPortalTokens();
      setUser(null);
      setVendor(null);
      queryClient.clear();
    }
  };

  const isAdminSession = Boolean(!loading && user && user.role !== 'vendor');

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={{ user, vendor, loading, refreshSession, logout }}>
        {isAdminSession && <AdminRealtimeNotifier />}
        {children}
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}
