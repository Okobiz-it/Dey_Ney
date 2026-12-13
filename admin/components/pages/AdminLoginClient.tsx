'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { portalFetch, storePortalTokens } from '@/lib/api';
import { usePortalAuth } from '@/components/Providers';
import { PortalAuthArtwork, PortalLogoMark } from '@/components/PortalArt';

export default function AdminLoginPage() {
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
      const res = await portalFetch<{ accessToken?: string; refreshToken?: string }>('/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      storePortalTokens(res.data?.accessToken, res.data?.refreshToken);
      await refreshSession();
      router.push('/admin/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-warm p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded border border-border bg-surface shadow-xl md:grid-cols-12">
        <div className="portal-auth-bg hidden flex-col justify-between p-8 text-white md:col-span-5 md:flex">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded bg-white p-1">
              <img src="/images/deyney-icon.png" alt="DeyNey" className="h-7 w-7 object-contain" />
            </span>
            <span className="text-lg font-extrabold">DeyNey Admin</span>
          </div>
          <div className="my-6">
            <PortalAuthArtwork variant="admin" />
          </div>
          <p className="text-xs leading-relaxed text-emerald-100/85">
            Central governance for listing moderation, 2-month expiry lifecycle, inventory control,
            admin live chat, and Steadfast/Pathao courier operations.
          </p>
        </div>

        <div className="p-7 sm:p-10 md:col-span-7">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded bg-ink-primary text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-ink-primary">Administrator Sign In</h1>
              <p className="text-xs text-ink-secondary">DeyNey Marketplace Control Panel</p>
            </div>
          </div>

          {error && (
            <div role="alert" className="mt-4 rounded bg-rose-50 p-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="a-email" className="block text-xs font-semibold text-ink-primary">
                Admin Email
              </label>
              <input
                id="a-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded border border-border bg-background px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="a-pass" className="block text-xs font-semibold text-ink-primary">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="a-pass"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded border border-border bg-background px-3.5 pr-10 text-sm"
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
              className="min-h-[46px] w-full rounded-full bg-ink-primary text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'Authenticating...' : 'Sign In to Admin Control'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
