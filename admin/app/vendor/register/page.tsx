'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BD_DISTRICTS, portalFetch } from '@/lib/api';
import { PortalAuthArtwork, PortalLogoMark } from '@/components/PortalArt';

export default function VendorRegisterPage() {
  const [form, setForm] = useState({
    businessName: '',
    contactPerson: '',
    email: '',
    phone: '',
    password: '',
    district: 'Dhaka',
    area: '',
    address: '',
    description: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ status: string; devVerificationToken?: string } | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await portalFetch<{ status: string; devVerificationToken?: string }>(
        '/auth/vendor/register',
        { method: 'POST', body: JSON.stringify(form) }
      );
      setResult(res.data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verifyNow = async (token: string) => {
    try {
      await portalFetch('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) });
      setVerifyMsg('Email verified! You can now sign in and await administrator activation.');
    } catch (err) {
      setVerifyMsg((err as Error).message);
    }
  };

  if (result) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-warm p-4">
        <div className="w-full max-w-lg rounded-3xl border border-border bg-surface p-8 shadow-xl">
          <h1 className="text-xl font-bold text-brand-primary">Vendor Registration Received</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Account status: <strong>{result.status}</strong>. Please verify your email address and
            wait for an administrator to activate your store.
          </p>

          {result.devVerificationToken && (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p>Development Verification Token: <code>{result.devVerificationToken}</code></p>
              <button
                type="button"
                onClick={() => verifyNow(result.devVerificationToken!)}
                className="mt-2 rounded-full bg-brand-primary px-4 py-1.5 font-semibold text-white"
              >
                Verify Email Now
              </button>
            </div>
          )}

          {verifyMsg && <p className="mt-3 text-xs font-medium text-emerald-800">{verifyMsg}</p>}

          <Link
            href="/vendor/login"
            className="mt-6 inline-block rounded-full bg-brand-primary px-6 py-2.5 text-sm font-bold text-white"
          >
            Go to Vendor Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-warm p-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-border bg-surface shadow-xl lg:grid-cols-12">
        <div className="portal-auth-bg hidden flex-col justify-between p-8 text-white lg:col-span-4 lg:flex">
          <div className="flex items-center gap-2.5">
            <PortalLogoMark className="h-9 w-9 rounded-xl ring-1 ring-white/20" />
            <span className="text-lg font-extrabold">Join BongoHaat</span>
          </div>
          <div className="my-6">
            <PortalAuthArtwork variant="vendor" />
          </div>
          <p className="text-xs leading-relaxed text-emerald-100/85">
            Create your verified seller storefront and connect with customers across all 64
            districts of Bangladesh.
          </p>
        </div>

        <div className="p-7 sm:p-9 lg:col-span-8">
          <h1 className="text-2xl font-bold text-ink-primary">Register Your Bangladeshi Store</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Create a vendor account to list products after administrator approval.
          </p>

          {error && (
            <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="r-biz" className="block text-xs font-semibold">
                  Business / Store Name *
                </label>
                <input
                  id="r-biz"
                  required
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="r-person" className="block text-xs font-semibold">
                  Contact Person *
                </label>
                <input
                  id="r-person"
                  required
                  autoComplete="name"
                  value={form.contactPerson}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="r-email" className="block text-xs font-semibold">
                  Email Address *
                </label>
                <input
                  id="r-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="r-phone" className="block text-xs font-semibold">
                  BD Mobile Number *
                </label>
                <input
                  id="r-phone"
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="r-district" className="block text-xs font-semibold">
                  District *
                </label>
                <select
                  id="r-district"
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-sm"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="r-area" className="block text-xs font-semibold">
                  Area / Thana
                </label>
                <input
                  id="r-area"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="r-pass" className="block text-xs font-semibold">
                Password * (min 8 characters)
              </label>
              <input
                id="r-pass"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="r-desc" className="block text-xs font-semibold">
                Business Description
              </label>
              <textarea
                id="r-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-background p-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] w-full rounded-full bg-brand-primary text-sm font-bold text-white transition-colors hover:bg-brand-secondary disabled:opacity-50"
            >
              {busy ? 'Creating Vendor Account...' : 'Submit Vendor Registration'}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-ink-secondary">
            Already registered?{' '}
            <Link href="/vendor/login" className="font-bold text-brand-primary hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
