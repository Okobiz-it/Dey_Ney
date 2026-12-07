'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

export function PaginationBar({
  page,
  limit,
  total,
  totalPages,
  onPageChange,
}: PaginationBarProps) {
  if (total === 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  const pages: number[] = [];
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(totalPages, page + 2);
  for (let p = startPage; p <= endPage; p += 1) {
    pages.push(p);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-xs shadow-sm">
      <p className="font-medium text-ink-secondary tabular-nums">
        Showing <span className="font-bold text-ink-primary">{start}</span>–
        <span className="font-bold text-ink-primary">{end}</span> of{' '}
        <span className="font-bold text-ink-primary">{total}</span> items
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary transition-colors hover:border-brand-primary disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`min-w-[32px] rounded-lg border px-2.5 py-1.5 font-bold tabular-nums transition-colors ${
              p === page
                ? 'border-brand-primary bg-brand-primary text-white'
                : 'border-border bg-background text-ink-primary hover:border-brand-primary'
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-ink-primary transition-colors hover:border-brand-primary disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
