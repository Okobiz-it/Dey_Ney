import type { Metadata } from 'next';
import { ManageProductsClient } from '@/components/manage/ManageProductsClient';

export const metadata: Metadata = {
  title: 'Manage Products | DeyNey',
  description: 'Check listing status, edit, unlist, or delete your submitted DeyNey product using your Product ID and password.',
};

export default function ManageProductsPage() {
  return (
    <main className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
      <ManageProductsClient />
    </main>
  );
}
