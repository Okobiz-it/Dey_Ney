import { AdminProductDetailView } from '@/components/AdminProductDetailView';

export default async function AdminApprovalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AdminProductDetailView
      productId={id}
      mode="approval"
      backHref="/admin/approvals"
      backLabel="Back to Queue"
    />
  );
}
