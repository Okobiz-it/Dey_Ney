'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { ProductForm } from '@/components/ProductForm';
import { portalFetch } from '@/lib/api';

export default function VendorEditProductPage() {
  const params = useParams<{ id: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ['vendor-product-detail', params.id],
    queryFn: () =>
      portalFetch<{ product: any; moderationLogs: any[] }>(`/products/vendor/mine/${params.id}`).then(
        (r) => r.data
      ),
  });

  return (
    <PortalShell portalKind="vendor">
      <div className="mx-auto max-w-4xl space-y-5">
        <h1 className="text-xl font-bold text-ink-primary">Edit Product Listing</h1>
        {isLoading ? (
          <p className="text-sm text-ink-secondary">Loading product...</p>
        ) : error ? (
          <p className="rounded-lg bg-rose-50 p-4 text-sm text-rose-800">{(error as Error).message}</p>
        ) : (
          <>
            <ProductForm mode="vendor_edit" initialProduct={data?.product} />
            {data?.moderationLogs && data.moderationLogs.length > 0 && (
              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="text-sm font-bold text-ink-primary">Moderation History</h2>
                <ul className="mt-3 divide-y divide-border text-xs">
                  {data.moderationLogs.map((log: any) => (
                    <li key={log._id} className="py-2 flex items-center justify-between gap-4">
                      <div>
                        <span className="font-semibold capitalize">{log.action.replace('_', ' ')}</span>
                        {log.reason && <span className="ml-2 text-ink-secondary">— {log.reason}</span>}
                      </div>
                      <span className="text-ink-secondary">
                        {new Date(log.createdAt).toLocaleString('en-BD')}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </PortalShell>
  );
}
