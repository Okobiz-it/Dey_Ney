'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export const STATUS_BADGE: Record<string, string> = {
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  pending_review: 'border-amber-200 bg-amber-50 text-amber-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
  suspended: 'border-rose-200 bg-rose-50 text-rose-800',
  draft: 'border-border bg-surface-warm text-ink-secondary',
  archived: 'border-border bg-surface-warm text-ink-secondary',
};

export function computeDiscount(product: any): {
  hasDiscount: boolean;
  finalPrice: number | null;
  originalPrice: number | null;
  badgeLabel: string;
} {
  const price = product?.price;
  if (price === null || price === undefined || price <= 0) {
    return { hasDiscount: false, finalPrice: price ?? null, originalPrice: null, badgeLabel: '' };
  }
  if (product.discountType === 'fixed' && Number(product.discountValue) > 0) {
    const off = Number(product.discountValue);
    const finalPrice = Math.max(0, Math.round(price - off));
    return {
      hasDiscount: finalPrice < price,
      finalPrice,
      originalPrice: price,
      badgeLabel: `-৳${new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 }).format(off)}`,
    };
  }
  const pct =
    Number(product.discountPercent) > 0
      ? Number(product.discountPercent)
      : product.discountType !== 'fixed' && Number(product.discountValue) > 0
      ? Number(product.discountValue)
      : 0;
  if (pct > 0) {
    const finalPrice = Math.max(0, Math.round(price - (price * pct) / 100));
    return {
      hasDiscount: finalPrice < price,
      finalPrice,
      originalPrice: price,
      badgeLabel: `-${pct}%`,
    };
  }
  return { hasDiscount: false, finalPrice: price, originalPrice: null, badgeLabel: '' };
}

function computeTargetExpiry(product: any): Date | null {
  if (product.expiresAt) {
    const d = new Date(product.expiresAt);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (product.ownershipType !== 'admin' && product.status === 'approved') {
    const base = new Date(product.approvedAt || product.publishedAt || product.createdAt);
    if (Number.isNaN(base.getTime())) return null;
    const fallback = new Date(base);
    fallback.setMonth(fallback.getMonth() + 2);
    return fallback;
  }
  return null;
}

export function SellerExpiryTimer({ product }: { product: any }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (product.ownershipType === 'admin') {
    return (
      <p className="flex items-center gap-2 rounded bg-surface-warm p-2.5 text-xs text-ink-secondary">
        <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
        <span>Official DeyNey listing (no auto-expiry)</span>
      </p>
    );
  }

  const targetDate = computeTargetExpiry(product);
  if (!targetDate) {
    return (
      <p className="flex items-center gap-2 rounded bg-surface-warm p-2.5 text-xs text-ink-secondary">
        <Clock className="h-4 w-4 shrink-0 text-brand-primary" />
        <span>Auto-expires 2 months after approval</span>
      </p>
    );
  }

  const diffMs = targetDate.getTime() - nowMs;
  if (diffMs <= 0) {
    return (
      <div className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
        <Clock className="h-4 w-4 shrink-0" />
        <div>
          <p className="font-bold">Expired</p>
          <p className="text-[11px]">Expired on {targetDate.toLocaleDateString('en-BD')}</p>
        </div>
      </div>
    );
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  return (
    <div className="flex items-start gap-2 rounded border border-border bg-surface-warm p-2.5 text-xs text-ink-secondary">
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
      <div className="min-w-0 space-y-0.5">
        <p className="font-semibold text-ink-primary">
          Auto-expires in{' '}
          <span className="font-bold tabular-nums text-brand-primary">
            {days}d {hours}h {minutes}m
          </span>
        </p>
        <p className="text-[11px] text-ink-secondary">
          Auto-expires 2 months after approval ({targetDate.toLocaleDateString('en-BD')})
        </p>
      </div>
    </div>
  );
}
