'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  CheckSquare,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  MessagesSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBag,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { formatCompactCount, portalFetch } from '@/lib/api';
import { usePortalAuth } from './Providers';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const VENDOR_NAV: NavItem[] = [
  { href: '/vendor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vendor/products', label: 'My Products', icon: Package },
  { href: '/vendor/inquiries', label: 'Inquiries', icon: MessageSquare },
  { href: '/vendor/profile', label: 'Store Profile', icon: Store },
  { href: '/vendor/settings', label: 'Account Settings', icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { href: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/approvals', label: 'Listing Approvals', icon: CheckSquare },
  { href: '/admin/products', label: 'All Products', icon: Package },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree },
  { href: '/admin/sellers', label: 'Sellers', icon: Users },
  { href: '/admin/inquiries', label: 'Inquiry & Reports', icon: MessageSquare },
  { href: '/admin/chats', label: 'Live Chats', icon: MessagesSquare },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

const SIDEBAR_STORAGE_KEY = 'dn_portal_sidebar_collapsed';
let cachedSidebarCollapsed: boolean | null = null;

export function PortalShell({
  portalKind,
  children,
}: {
  portalKind: 'vendor' | 'admin';
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, vendor, loading, logout } = usePortalAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => cachedSidebarCollapsed ?? false);
  const [animateSidebar, setAnimateSidebar] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
      cachedSidebarCollapsed = saved;
      setCollapsed(saved);
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const toggleCollapsed = (next: boolean) => {
    cachedSidebarCollapsed = next;
    setAnimateSidebar(true);
    setCollapsed(next);
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage write errors
    }
  };

  const unreadSummaryQuery = useQuery({
    queryKey: ['admin-unread-counts'],
    enabled: Boolean(user && portalKind === 'admin'),
    queryFn: () =>
      portalFetch<{
        unreadInquiries: number;
        unreadChats: number;
        unreadApprovals: number;
        unreadOrders: number;
      }>('/notifications/unread-summary').then((r) => r.data),
    refetchInterval: 30_000,
  });

  const unreadInquiries = unreadSummaryQuery.data?.unreadInquiries ?? 0;
  const unreadChats = unreadSummaryQuery.data?.unreadChats ?? 0;
  const unreadApprovals = unreadSummaryQuery.data?.unreadApprovals ?? 0;
  const unreadOrders = unreadSummaryQuery.data?.unreadOrders ?? 0;

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(portalKind === 'admin' ? '/admin/login' : '/vendor/login');
      return;
    }
    if (portalKind === 'vendor' && user.role !== 'vendor') {
      router.replace('/admin/dashboard');
    } else if (portalKind === 'admin' && user.role === 'vendor') {
      router.replace('/vendor/dashboard');
    }
  }, [loading, user, portalKind, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm font-medium text-ink-secondary">
        Verifying portal session...
      </div>
    );
  }

  const navItems = portalKind === 'admin' ? ADMIN_NAV : VENDOR_NAV;
  const homeHref = portalKind === 'admin' ? '/admin/dashboard' : '/vendor/dashboard';

  const renderSidebarContent = (isCollapsed: boolean, isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col bg-[#0C3B32] text-emerald-50">
      <div
        className={`flex items-center border-b border-white/10 py-4 ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {isCollapsed ? (
          <div className="group relative flex h-9 w-9 items-center justify-center">
            <span className="flex h-9 w-9 items-center justify-center rounded bg-white p-1 transition-opacity duration-150 group-hover:opacity-0 group-focus-within:opacity-0">
              <img src="/images/deyney-icon.png" alt="DeyNey" className="h-7 w-7 object-contain" />
            </span>
            <button
              type="button"
              onClick={() => toggleCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="absolute inset-0 flex items-center justify-center rounded bg-white/15 text-white opacity-0 transition-opacity duration-150 hover:bg-white/25 group-hover:opacity-100 focus-visible:opacity-100"
            >
              <PanelLeftOpen className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <>
            <Link href={homeHref} className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-white p-1">
                <img src="/images/deyney-icon.png" alt="DeyNey" className="h-7 w-7 object-contain" />
              </span>
              <div className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-extrabold tracking-tight text-white">
                  DeyNey
                </span>
                <span className="block truncate text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {portalKind === 'admin' ? 'Admin Control' : 'Vendor Portal'}
                </span>
              </div>
            </Link>

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded p-1.5 text-emerald-200 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => toggleCollapsed(true)}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="hidden rounded p-1.5 text-emerald-200/80 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </>
        )}
      </div>

      <nav
        aria-label="Portal navigation"
        className={`flex-1 space-y-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isCollapsed ? 'p-2' : 'p-3'
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const badgeCount =
            portalKind === 'admin' && item.href === '/admin/approvals'
              ? unreadApprovals
              : portalKind === 'admin' && item.href === '/admin/orders'
              ? unreadOrders
              : portalKind === 'admin' && item.href === '/admin/inquiries'
              ? unreadInquiries
              : portalKind === 'admin' && item.href === '/admin/chats'
              ? unreadChats
              : 0;
          const badgeText = formatCompactCount(badgeCount);

          return (
            <Link
              key={item.href}
              href={item.href}
              title={isCollapsed ? item.label : undefined}
              aria-label={isCollapsed ? item.label : undefined}
              onClick={() => setSidebarOpen(false)}
              className={`relative flex items-center rounded py-2.5 text-xs font-semibold transition-all ${
                isCollapsed
                  ? 'justify-center px-0'
                  : `gap-3 px-3 ${badgeText ? 'pr-11' : ''}`
              } ${
                active
                  ? 'bg-accent text-ink-primary shadow-sm'
                  : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
              {badgeText && (
                <span
                  aria-label={`${badgeCount} unread`}
                  className={`absolute inline-flex items-center justify-center rounded font-bold leading-none ${
                    isCollapsed
                      ? 'right-1 top-1 min-w-[16px] px-1 py-0.5 text-[9px]'
                      : 'right-2 top-1.5 min-w-[18px] px-1.5 py-0.5 text-[10px]'
                  } ${active ? 'bg-[#0C3B32] text-white' : 'bg-amber-400 text-[#0C3B32]'}`}
                >
                  {badgeText}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className={`border-t border-white/10 text-xs ${isCollapsed ? 'p-2' : 'p-3'}`}>
        <button
          type="button"
          title={isCollapsed ? 'Sign Out' : undefined}
          aria-label="Sign Out"
          onClick={async () => {
            await logout();
            router.push(portalKind === 'admin' ? '/admin/login' : '/vendor/login');
          }}
          className={`flex w-full items-center rounded py-2.5 font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 hover:text-white ${
            isCollapsed ? 'justify-center px-0' : 'gap-2 px-3'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-background">
      <aside
        className={`hidden shrink-0 overflow-hidden ${
          animateSidebar ? 'transition-[width] duration-200 ease-out ' : ''
        }lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        }`}
      >
        {renderSidebarContent(collapsed, false)}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[85vw] shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      <div
        className={`flex min-w-0 flex-1 flex-col ${
          animateSidebar ? 'transition-[padding] duration-200 ease-out ' : ''
        }${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}
      >
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar navigation"
              className="shrink-0 rounded border border-border bg-background p-2 text-ink-primary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink-primary">
                {portalKind === 'vendor' ? vendor?.businessName || user.name : user.name}
              </p>
              <p className="truncate text-[11px] text-ink-secondary sm:text-xs">
                {user.email} &middot;{' '}
                <span className="font-semibold uppercase text-brand-primary">{user.role}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {portalKind === 'vendor' && vendor && (
              <span
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold sm:px-3 ${
                  vendor.status === 'active'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    : vendor.status === 'pending'
                    ? 'border border-amber-200 bg-amber-50 text-amber-800'
                    : 'border border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    vendor.status === 'active'
                      ? 'bg-emerald-600'
                      : vendor.status === 'pending'
                      ? 'bg-amber-500'
                      : 'bg-rose-600'
                  }`}
                  aria-hidden="true"
                />
                {vendor.status}
              </span>
            )}
          </div>
        </header>

        {portalKind === 'vendor' && vendor?.status === 'pending' && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:px-6">
            <strong>Pending Admin Approval:</strong> You can update your store profile, and once an
            administrator activates your vendor account you can submit listings for review.
          </div>
        )}

        <main className="portal-animate-in flex-1 p-3 sm:p-5 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
