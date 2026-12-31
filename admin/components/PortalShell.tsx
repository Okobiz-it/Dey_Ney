'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  FileText,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  MessagesSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingBag,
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
  children?: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const ADMIN_NAV: NavItem[] = [
  { href: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/approvals', label: 'Listing Approvals', icon: CheckSquare },
  { href: '/admin/products', label: 'All Products', icon: Package },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree },
  { href: '/admin/banners', label: 'Banners', icon: ImageIcon },
  { href: '/admin/sellers', label: 'Sellers', icon: Users },
  { href: '/admin/inquiries', label: 'Inquiry & Reports', icon: MessageSquare },
  { href: '/admin/chats', label: 'Live Chats', icon: MessagesSquare },
  {
    href: '/admin/legal',
    label: 'Legal Pages',
    icon: Scale,
    children: [
      { href: '/admin/legal/privacy', label: 'Privacy Policy', icon: ShieldCheck },
      { href: '/admin/legal/terms', label: 'Terms & Conditions', icon: FileText },
    ],
  },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

const SIDEBAR_STORAGE_KEY = 'dn_portal_sidebar_collapsed';
let cachedSidebarCollapsed: boolean | null = null;

export function PortalShell({
  children,
}: {
  portalKind?: 'admin';
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = usePortalAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(() => ({
    '/admin/legal': pathname.startsWith('/admin/legal'),
  }));
  const [collapsed, setCollapsed] = useState<boolean>(() => cachedSidebarCollapsed ?? false);
  const [animateSidebar, setAnimateSidebar] = useState(false);

  useEffect(() => {
    if (pathname.startsWith('/admin/legal')) {
      setOpenMenus((prev) => (prev['/admin/legal'] ? prev : { ...prev, '/admin/legal': true }));
    }
  }, [pathname]);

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
    enabled: Boolean(user),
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
      router.replace('/admin/login');
      return;
    }
    if (user.role === 'vendor') {
      router.replace('/admin/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm font-medium text-ink-secondary">
        Verifying portal session...
      </div>
    );
  }

  const navItems = ADMIN_NAV;
  const homeHref = '/admin/dashboard';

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
                  Admin Control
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
            item.href === '/admin/approvals'
              ? unreadApprovals
              : item.href === '/admin/orders'
              ? unreadOrders
              : item.href === '/admin/inquiries'
              ? unreadInquiries
              : item.href === '/admin/chats'
              ? unreadChats
              : 0;
          const badgeText = formatCompactCount(badgeCount);

          if (item.children && item.children.length > 0) {
            const isOpen = Boolean(openMenus[item.href]);
            if (isCollapsed) {
              return (
                <Link
                  key={item.href}
                  href={item.children[0].href}
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => setSidebarOpen(false)}
                  className={`relative flex items-center justify-center rounded px-0 py-2.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-accent text-ink-primary shadow-sm'
                      : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                </Link>
              );
            }

            return (
              <div key={item.href} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenus((prev) => ({ ...prev, [item.href]: !prev[item.href] }))
                  }
                  className={`flex w-full items-center justify-between gap-2 rounded px-3 py-2.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-white/15 text-white'
                      : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="ml-4 space-y-0.5 border-l border-white/15 pl-2.5">
                    {item.children.map((sub) => {
                      const SubIcon = sub.icon;
                      const subActive =
                        pathname === sub.href || pathname.startsWith(`${sub.href}/`);
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex items-center gap-2.5 rounded px-2.5 py-2 text-[11px] font-semibold transition-all ${
                            subActive
                              ? 'bg-accent text-ink-primary shadow-sm'
                              : 'text-emerald-100/75 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <SubIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{sub.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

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
            router.push('/admin/login');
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

      <div
        className={`fixed inset-0 z-50 flex transition-opacity duration-250 lg:hidden ${
          sidebarOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div
          className={`fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-250 ${
            sidebarOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          className={`relative z-10 h-full w-64 max-w-[85vw] shadow-2xl transition-transform duration-300 ease-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarContent(false, true)}
        </aside>
      </div>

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
              <p className="truncate text-sm font-bold text-ink-primary">{user.name}</p>
              <p className="truncate text-[11px] text-ink-secondary sm:text-xs">
                {user.email} &middot;{' '}
                <span className="font-semibold uppercase text-brand-primary">{user.role}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3" />
        </header>

        <main className="portal-animate-in flex-1 p-3 sm:p-5 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
