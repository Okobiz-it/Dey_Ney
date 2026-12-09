'use client';

import { useParams } from 'next/navigation';
import { AdminProductDetailView } from '@/components/AdminProductDetailView';

export default function AdminApprovalDetailPage() {
  const params = useParams<{ id: string }>();

  return (
    <AdminProductDetailView
      productId={params?.id || ''}
      mode="approval"
      backHref="/admin/approvals"
      backLabel="Back to Queue"
    />
  );
}
