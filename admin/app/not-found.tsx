'use client';

import Link from 'next/link';
import { ArrowLeft, LayoutDashboard, ShieldAlert } from 'lucide-react';

export default function AdminNotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-lg overflow-hidden rounded border border-border bg-surface shadow-sm">
        {/* Emerald Control Header Strip */}
        <div className="flex items-center justify-between bg-[#0B3B32] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/deyney-icon.png"
              alt="DeyNey"
              className="h-7 w-7 rounded bg-white p-0.5 object-contain"
            />
            <div>
              <p className="text-xs font-bold tracking-wide">DeyNey Admin Control</p>
              <p className="text-[10px] text-emerald-200">Error 404 · Route Not Found</p>
            </div>
          </div>
          <span className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-bold">
            404
          </span>
        </div>

        <div className="space-y-5 p-7 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-brand-primary">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-ink-primary">Admin Page Not Found</h1>
            <p className="text-xs leading-relaxed text-ink-secondary">
              The admin route or resource ID you requested does not exist or may have been moved.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              href="/admin/dashboard"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-bold text-white shadow-sm hover:bg-brand-secondary"
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              Go to Overview
            </Link>
            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-border bg-background px-4 text-xs font-semibold text-ink-primary hover:border-brand-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Go Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
