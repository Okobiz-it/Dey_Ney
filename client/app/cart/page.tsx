import type { Metadata } from 'next';
import { CartPageClient } from '@/components/cart/CartPageClient';

export const metadata: Metadata = {
  title: 'Cart | DeyNey',
  description: 'Review your saved DeyNey products without an account and order individual items anytime.',
};

export default function CartPage() {
  return (
    <main className="mx-auto min-h-[calc(100vh-14rem)] max-w-7xl px-3 py-6 sm:px-4 sm:py-8">
      <CartPageClient />
    </main>
  );
}
