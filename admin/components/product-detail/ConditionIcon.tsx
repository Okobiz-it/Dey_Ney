'use client';

import { BadgeCheck, Package, Sparkles, ThumbsUp } from 'lucide-react';

function UsedHandsBoxIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3.25 16.5 5.8v5.1L12 13.45 7.5 10.9V5.8L12 3.25Z" />
      <path d="M7.5 5.8 12 8.35l4.5-2.55" />
      <path d="M12 8.35v5.1" />
      <path d="M4.2 10.5c-.7 0-1.2.6-1.2 1.3v4.4c0 .8.4 1.6 1 2.1l2.7 2.45" />
      <path d="M5.5 14.5v-3.2c0-.6.5-1.1 1.1-1.1.6 0 1.1.5 1.1 1.1v3.7l1.8 1.5c.5.4.6 1.1.2 1.6-.4.5-1.1.5-1.6.1" />
      <path d="M19.8 10.5c.7 0 1.2.6 1.2 1.3v4.4c0 .8-.4 1.6-1 2.1l-2.7 2.45" />
      <path d="M18.5 14.5v-3.2c0-.6-.5-1.1-1.1-1.1-.6 0-1.1.5-1.1 1.1v3.7l-1.8 1.5c-.5.4-.6 1.1-.2 1.6.4.5 1.1.5 1.6.1" />
    </svg>
  );
}

export const ADMIN_CONDITION_LABELS: Record<string, string> = {
  new: 'Brand New',
  like_new: 'Used – Like New',
  good: 'Used – Good',
  fair: 'Used – Fair',
  used: 'Used',
};

export function ConditionIcon({
  condition,
  className = 'h-3.5 w-3.5 text-brand-primary',
}: {
  condition?: string | null;
  className?: string;
}) {
  switch (condition) {
    case 'new':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'like_new':
      return <BadgeCheck className={className} aria-hidden="true" />;
    case 'good':
      return <ThumbsUp className={className} aria-hidden="true" />;
    case 'fair':
      return <Package className={className} aria-hidden="true" />;
    case 'used':
    default:
      return <UsedHandsBoxIcon className={className} />;
  }
}
