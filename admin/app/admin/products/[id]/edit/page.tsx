import { AdminEditProductClient } from '@/components/pages/AdminEditProductClient';

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminEditProductClient id={id} />;
}
