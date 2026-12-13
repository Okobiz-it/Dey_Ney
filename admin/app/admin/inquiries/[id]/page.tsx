import { AdminInquiryDetailClient } from '@/components/inquiries/AdminInquiryDetailClient';

export default async function AdminInquiryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminInquiryDetailClient id={id} />;
}
