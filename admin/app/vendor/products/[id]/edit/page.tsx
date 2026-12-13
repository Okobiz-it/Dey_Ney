import { VendorEditProductClient } from '@/components/pages/VendorEditProductClient';

export default async function VendorEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <VendorEditProductClient id={id} />;
}
