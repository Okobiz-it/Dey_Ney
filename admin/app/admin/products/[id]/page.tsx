import { AdminProductDetailView } from '@/components/AdminProductDetailView';

export default async function AdminProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AdminProductDetailView
      productId={id}
      mode="product"
      backHref="/admin/products"
      backLabel="Back to All Products"
    />
  );
}
