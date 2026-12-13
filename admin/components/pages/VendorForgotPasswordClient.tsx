'use client';

import Link from 'next/link';
import { useState } from 'react';
import { portalFetch } from '@/lib/api';

export default function VendorForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await portalFetch<{ devResetToken?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      if (res.data.devResetToken) setToken(res.data.devResetToken);
      setMessage('Check your email for the password reset token.');
      setStep('reset');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const applyReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await portalFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password: newPassword }),
      });
      setStep('done');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-warm p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7">
        <h1 className="text-xl font-bold text-ink-primary">Reset Vendor Password</h1>

        {error && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
        {message && <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">{message}</p>}

        {step === 'request' && (
          <form onSubmit={requestReset} className="mt-5 space-y-4">
            <div>
              <label htmlFor="fp-email" className="block text-xs font-semibold">
                Account Email
              </label>
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm"
              />
            </div>
            <button type="submit" className="min-h-[42px] w-full rounded-lg bg-brand-primary text-sm font-semibold text-white">
              Request Reset Token
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={applyReset} className="mt-5 space-y-4">
            <div>
              <label htmlFor="fp-token" className="block text-xs font-semibold">
                Reset Token
              </label>
              <input
                id="fp-token"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="fp-pass" className="block text-xs font-semibold">
                New Password (min 8 chars)
              </label>
              <input
                id="fp-pass"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm"
              />
            </div>
            <button type="submit" className="min-h-[42px] w-full rounded-lg bg-brand-primary text-sm font-semibold text-white">
              Update Password
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-5 space-y-4 text-sm">
            <p>Password updated successfully.</p>
            <Link href="/vendor/login" className="inline-block rounded-lg bg-brand-primary px-4 py-2 font-semibold text-white">
              Return to Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
