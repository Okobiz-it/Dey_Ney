import type { Metadata } from 'next';
import { AdminBannersClient } from '@/components/pages/AdminBannersClient';

export const metadata: Metadata = {
  title: 'Homepage Banners | DeyNey Admin',
};

export default function AdminBannersPage() {
  return <AdminBannersClient />;
}
