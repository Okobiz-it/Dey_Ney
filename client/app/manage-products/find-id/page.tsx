import type { Metadata } from 'next';
import { FindProductIdClient } from '@/components/manage/FindProductIdClient';

export const metadata: Metadata = {
  title: 'Find Product ID | DeyNey',
  description: 'Lost your DeyNey Product ID? Paste your product link here to find it instantly.',
};

export default function FindProductIdPage() {
  return (
    <main className="mx-auto min-h-[calc(100vh-14rem)] max-w-7xl px-3 py-6 sm:px-4 sm:py-8">
      <FindProductIdClient />
    </main>
  );
}
