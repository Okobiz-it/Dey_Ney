'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  CheckSquare,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  MessagesSquare,
  Package,
  ScrollText,
  Settings,
  Sliders,
  Store,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { CLIENT_SITE_URL, portalFetch } from '@/lib/api';
import { usePortalAuth } from './Providers';
import { PortalLogoMark } from './PortalArt';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const VENDOR_NAV: NavItem[] = [
  { href: '/vendor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vendor/products', label: 'My Products', icon: Package },
  { href: '/vendor/inquiries', label: 'Inquiries', icon: MessageSquare },
  { href: '/vendor/chats', label: 'Live Chats', icon: MessagesSquare },
  { href: '/vendor/profile', label: 'Store Profile', icon: Store },
  { href: '/vendor/settings', label: 'Account Settings', icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { href: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/approvals', label: 'Listing Approvals', icon: CheckSquare },
  { href: '/admin/products', label: 'All Products', icon: Package },
  { href: '/admin/categories', label: 'Categories', icon: FolderTree },
  { href: '/admin/customers', label: 'Customer Visitors', icon: Users },
  { href: '/admin/inquiries', label: 'Inquiries', icon: MessageSquare },
  { href: '/admin/chats', label: 'Live Chats', icon: MessagesSquare },
  { href: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { href: '/admin/couriers', label: 'Couriers (Steadfast/Pathao)', icon: Truck },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/recommendations', label: 'Recommendations', icon: Sliders },
  { href: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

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

  const notificationsQuery = useQuery({
    queryKey: ['portal-notifications'],
    enabled: Boolean(user),
    queryFn: () =>
      portalFetch<{ unreadCount: number }>('/notifications').then((r) => r.data),
  });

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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0C3B32] text-emerald-50">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <Link
          href={portalKind === 'admin' ? '/admin/dashboard' : '/vendor/dashboard'}
          className="flex items-center gap-2.5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded bg-white p-1">
            <img src="/images/deyney-icon.png" alt="DeyNey" className="h-7 w-7 object-contain" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-extrabold tracking-tight text-white">DeyNey</span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Admin Control
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-emerald-200 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Portal navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                active
                  ? 'bg-accent text-ink-primary shadow-sm'
                  : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-white/10 p-3 text-xs">
        <a
          href={CLIENT_SITE_URL}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 font-semibold text-white transition-colors hover:bg-white/10"
        >
          <span>Public Marketplace</span>
          <ExternalLink className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push(portalKind === 'admin' ? '/admin/login' : '/vendor/login');
          }}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 hover:text-white"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar navigation"
              className="rounded-xl border border-border bg-background p-2 text-ink-primary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-bold text-ink-primary">
                {portalKind === 'vendor' ? vendor?.businessName || user.name : user.name}
              </p>
              <p className="text-xs text-ink-secondary">
                {user.email} &middot; <span className="font-semibold uppercase text-brand-primary">{user.role}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {portalKind === 'vendor' && vendor && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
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
            <span
              aria-label="Unread notifications"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-warm px-3 py-1.5 text-xs font-semibold text-ink-primary"
            >
              <Bell className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              {notificationsQuery.data?.unreadCount ?? 0}
            </span>
          </div>
        </header>

        {portalKind === 'vendor' && vendor?.status === 'pending' && (
          <div className="border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900">
            <strong>Pending Admin Approval:</strong> You can update your store profile, and once an
            administrator activates your vendor account you can submit listings for review.
          </div>
        )}

        <main className="portal-animate-in flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
