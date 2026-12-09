'use client';

import { useParams } from 'next/navigation';
import { AdminProductDetailView } from '@/components/AdminProductDetailView';

export default function AdminProductDetailPage() {
  const params = useParams<{ id: string }>();

  return (
    <AdminProductDetailView
      productId={params?.id || ''}
      mode="product"
      backHref="/admin/products"
      backLabel="Back to All Products"
    />
  );
}
