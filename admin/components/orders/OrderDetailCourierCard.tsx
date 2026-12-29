'use client';

import { Check, CheckCircle2, Copy, PackageCheck, Truck } from 'lucide-react';

export function OrderDetailCourierCard({
  order,
  shipment,
  isDispatched,
  isLocked,
  copiedKey,
  onCopy,
  onOpenDispatch,
}: {
  order: any;
  shipment: any;
  isDispatched: boolean;
  isLocked: boolean;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  onOpenDispatch: () => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
          <Truck className="h-4 w-4 text-brand-primary" />
          Courier &amp; Webhook Tracking
        </h2>
        {isDispatched && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            <CheckCircle2 className="h-3 w-3" />
            Synced automatically via courier webhook
          </span>
        )}
      </div>

      <div className="p-5">
        {order.trackingCode || shipment ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                  Courier Provider
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-brand-primary">
                  <PackageCheck className="h-4 w-4" />
                  {order.courierProvider || shipment?.provider || 'Courier'}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                  Tracking Code
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="truncate font-mono text-xs font-bold text-ink-primary">
                    {order.trackingCode || shipment?.trackingCode || '—'}
                  </p>
                  {(order.trackingCode || shipment?.trackingCode) && (
                    <button
                      type="button"
                      onClick={() => onCopy('tracking', order.trackingCode || shipment?.trackingCode)}
                      className="rounded p-1 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
                    >
                      {copiedKey === 'tracking' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-background p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                  Live Courier Status
                </p>
                <p className="mt-1 text-xs font-bold capitalize text-ink-primary">
                  {String(order.courierStatus || shipment?.status || 'dispatched').replace(/_/g, ' ')}
                </p>
              </div>
            </div>

            {shipment?.statusHistory?.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  Shipment Timeline
                </p>
                <ol className="space-y-2.5 pl-1">
                  {shipment.statusHistory.map((step: any, idx: number) => (
                    <li key={idx} className="flex items-start gap-3 text-xs">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-primary ring-4 ring-emerald-50" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold capitalize text-ink-primary">
                          {String(step.status || '').replace(/_/g, ' ')}
                        </p>
                        {step.message && (
                          <p className="text-[11px] text-ink-secondary">{step.message}</p>
                        )}
                        {step.timestamp && (
                          <p className="mt-0.5 text-[10px] text-ink-secondary/80">
                            {new Date(step.timestamp).toLocaleString('en-BD')}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-border bg-background/60 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold text-ink-primary">Not dispatched yet</p>
              <p className="mt-0.5 text-[11px] text-ink-secondary">
                Book a Steadfast shipment to generate a tracking code and enable automatic webhook status updates.
              </p>
            </div>
            {!isLocked && (
              <button
                type="button"
                onClick={onOpenDispatch}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-secondary"
              >
                <Truck className="h-3.5 w-3.5" />
                Dispatch Now
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
