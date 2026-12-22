import type { Metadata } from 'next';
import { ManageProductsClient } from '@/components/manage/ManageProductsClient';

export const metadata: Metadata = {
  title: 'Manage Product | DeyNey',
  description: 'Check listing status, edit, unlist, or delete your submitted DeyNey product using your Product ID and password.',
};

export default function ManageProductsPage() {
  return (
    <main className="mx-auto min-h-[calc(100vh-14rem)] max-w-7xl px-3 py-6 sm:px-4 sm:py-8">
      <ManageProductsClient />
    </main>
  );
}
