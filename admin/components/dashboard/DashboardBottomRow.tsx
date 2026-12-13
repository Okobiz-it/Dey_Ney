'use client';

import Link from 'next/link';
import { Eye, FolderTree, Package } from 'lucide-react';
import { formatBdt, resolveAssetUrl } from '@/lib/api';

function formatActionLabel(action: string): string {
  return String(action || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getActionDotColor(action: string): string {
  const lower = String(action || '').toLowerCase();
  if (lower.includes('approv') || lower.includes('order') || lower.includes('creat')) {
    return 'bg-emerald-500 ring-emerald-100';
  }
  if (lower.includes('reject') || lower.includes('delet') || lower.includes('suspend')) {
    return 'bg-rose-500 ring-rose-100';
  }
  if (lower.includes('chat') || lower.includes('conversation')) {
    return 'bg-sky-500 ring-sky-100';
  }
  return 'bg-amber-500 ring-amber-100';
}

export function DashboardBottomRow({
  topProducts,
  categories,
  recentAuditLogs,
}: {
  topProducts: any[];
  categories: { categoryId: string; name: string; productCount: number; totalViews: number }[];
  recentAuditLogs?: any[];
}) {
  const totalCatViews = Math.max(
    1,
    categories.reduce((acc, c) => acc + (c.totalViews || 0), 0)
  );
  const maxCatViews = Math.max(1, ...categories.map((c) => c.totalViews || c.productCount));
  const maxTopViews = Math.max(1, ...topProducts.map((p) => p.viewCount || 0));

  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
      <div className="dashboard-panel flex h-[380px] flex-col p-4 sm:h-[430px] sm:p-6 md:col-span-2 xl:col-span-5">
        <div className="mb-4 flex shrink-0 items-center justify-between border-b border-border pb-3.5">
          <div>
            <h2 className="text-sm font-bold text-ink-primary">Top Performing Products</h2>
            <p className="text-[11px] text-ink-secondary">Highest traffic listings across DeyNey</p>
          </div>
          <Link href="/admin/products" className="text-xs font-semibold text-brand-primary hover:underline">
            View All
          </Link>
        </div>

        {topProducts.length === 0 ? (
          <p className="py-10 text-center text-xs text-ink-secondary">No product view metrics yet.</p>
        ) : (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {topProducts.slice(0, 5).map((p, idx) => {
              const pct = Math.max(6, Math.round(((p.viewCount || 0) / maxTopViews) * 100));
              const thumb = p.images?.[0]?.variants?.thumb || p.images?.[0]?.url;
              return (
                <Link
                  key={p._id}
                  href={`/admin/products/${p._id}`}
                  className="group flex items-center gap-3 rounded-xl border border-border/80 bg-background/50 p-3 transition-all hover:border-brand-primary/50 hover:bg-surface hover:shadow-sm"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      idx === 0
                        ? 'bg-amber-100 text-amber-900'
                        : idx === 1
                        ? 'bg-slate-200 text-slate-800'
                        : idx === 2
                        ? 'bg-orange-100 text-orange-900'
                        : 'bg-surface-warm text-ink-secondary'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  {thumb ? (
                    <img
                      src={resolveAssetUrl(thumb)}
                      alt={p.title}
                      className="h-11 w-11 shrink-0 rounded-xl border border-border bg-surface object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-warm text-ink-secondary">
                      <Package className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-ink-primary group-hover:text-brand-primary">
                        {p.title}
                      </p>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#135D4F]">
                        <Eye className="h-3 w-3" />
                        {p.viewCount ?? 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                      <span className="truncate">
                        {p.categoryId?.name || 'Marketplace'} &middot;{' '}
                        <span className="font-semibold text-ink-primary">
                          {formatBdt(p.price, p.priceType)}
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-warm">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#135D4F] to-[#2FA890]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="dashboard-panel flex h-[380px] flex-col p-4 sm:h-[430px] sm:p-6 md:col-span-1 xl:col-span-4">
        <div className="mb-4 flex shrink-0 items-center justify-between border-b border-border pb-3.5">
          <div>
            <h2 className="text-sm font-bold text-ink-primary">Category Demand</h2>
            <p className="text-[11px] text-ink-secondary">View share &amp; active catalog supply</p>
          </div>
          <Link
            href="/admin/categories"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
          >
            <FolderTree className="h-3.5 w-3.5" />
            Manage
          </Link>
        </div>

        {categories.length === 0 ? (
          <p className="py-10 text-center text-xs text-ink-secondary">No category metrics yet.</p>
        ) : (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            {categories.slice(0, 5).map((cat) => {
              const barPct = Math.max(
                6,
                Math.min(100, Math.round(((cat.totalViews || cat.productCount) / maxCatViews) * 100))
              );
              const sharePct = Math.round(((cat.totalViews || 0) / totalCatViews) * 100);
              return (
                <div key={cat.categoryId} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-ink-primary">
                      {cat.name || 'Uncategorized'}
                    </span>
                    <span className="shrink-0 tabular-nums text-[11px] text-ink-secondary">
                      <strong className="text-ink-primary">{cat.totalViews}</strong> views &middot;{' '}
                      {cat.productCount} items ({sharePct}%)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-warm">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#135D4F] via-[#1E7564] to-[#34A089]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="dashboard-panel flex h-[380px] flex-col p-4 sm:h-[430px] sm:p-6 md:col-span-1 xl:col-span-3">
        <div className="mb-4 flex shrink-0 items-center justify-between border-b border-border pb-3.5">
          <div>
            <h2 className="text-sm font-bold text-ink-primary">Recent Activity</h2>
            <p className="text-[11px] text-ink-secondary">Recent login history</p>
          </div>
        </div>

        {!recentAuditLogs?.length ? (
          <p className="py-10 text-center text-xs text-ink-secondary">No login history recorded yet.</p>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <ol className="relative ml-2 space-y-4 border-l border-border pl-4 text-xs">
              {recentAuditLogs.slice(0, 15).map((log) => (
                <li key={log._id} className="relative">
                  <span
                    className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ${getActionDotColor(
                      log.action
                    )}`}
                  />
                  <p className="truncate font-bold text-ink-primary">
                    {formatActionLabel(log.action)}
                  </p>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                    <span className="truncate">{log.actorId?.name || log.actorRole}</span>
                    <span className="shrink-0 tabular-nums">
                      {new Date(log.createdAt).toLocaleDateString('en-BD', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}
