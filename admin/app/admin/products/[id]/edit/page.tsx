'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { PortalShell } from '@/components/PortalShell';
import { ProductForm } from '@/components/ProductForm';
import { portalFetch } from '@/lib/api';

export default function AdminEditProductPage() {
  const params = useParams<{ id: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-product-detail', params.id],
    queryFn: () => portalFetch<any>(`/products/${params.id}`).then((r) => r.data),
  });

  return (
    <PortalShell portalKind="admin">
      <div className="mx-auto max-w-4xl space-y-4">
        <h1 className="text-xl font-bold text-ink-primary">Edit Marketplace Product</h1>
        {isLoading ? (
          <p className="text-sm text-ink-secondary">Loading...</p>
        ) : (
          <ProductForm mode="admin_edit" initialProduct={data} />
        )}
      </div>
    </PortalShell>
  );
}
