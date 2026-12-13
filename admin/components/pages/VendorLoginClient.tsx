'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { portalFetch, storePortalTokens } from '@/lib/api';
import { usePortalAuth } from '@/components/Providers';
import { PortalAuthArtwork, PortalLogoMark } from '@/components/PortalArt';

export default function VendorLoginPage() {
  const router = useRouter();
  const { refreshSession } = usePortalAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await portalFetch<{ accessToken?: string; refreshToken?: string }>('/auth/vendor/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      storePortalTokens(res.data?.accessToken, res.data?.refreshToken);
      await refreshSession();
      router.push('/vendor/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-warm p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-surface shadow-xl md:grid-cols-12">
        <div className="portal-auth-bg hidden flex-col justify-between p-8 text-white md:col-span-5 md:flex">
          <div className="flex items-center gap-2.5">
            <PortalLogoMark className="h-9 w-9 rounded-xl ring-1 ring-white/20" />
            <span className="text-lg font-extrabold">BongoHaat Vendor</span>
          </div>
          <div className="my-6">
            <PortalAuthArtwork variant="vendor" />
          </div>
          <p className="text-xs leading-relaxed text-emerald-100/85">
            Publish verified Bangladeshi products, track inquiries, and reply to buyers in real
            time.
          </p>
        </div>

        <div className="p-7 sm:p-10 md:col-span-7">
          <h1 className="text-2xl font-bold text-ink-primary">Vendor Portal Sign In</h1>
          <p className="mt-1 text-xs text-ink-secondary">Access your BongoHaat seller workspace</p>

          {error && (
            <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="v-email" className="block text-xs font-semibold text-ink-primary">
                Email Address
              </label>
              <input
                id="v-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border bg-background px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="v-password" className="block text-xs font-semibold text-ink-primary">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="v-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3.5 pr-10 text-sm"
                />
                <button
                  type="button"
                  aria-pressed={showPwd}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-secondary hover:text-ink-primary"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] w-full rounded-full bg-brand-primary text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-secondary disabled:opacity-50"
            >
              {busy ? 'Signing in...' : 'Sign In as Vendor'}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between text-xs text-ink-secondary">
            <Link href="/vendor/forgot-password" className="hover:text-brand-primary">
              Forgot password?
            </Link>
            <Link href="/vendor/register" className="font-bold text-brand-primary hover:underline">
              Register New Store
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
