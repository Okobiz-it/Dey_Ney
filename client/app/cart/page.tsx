import type { Metadata } from 'next';
import { CartPageClient } from '@/components/cart/CartPageClient';

export const metadata: Metadata = {
  title: 'Cart | DeyNey',
  description: 'Review your saved DeyNey products without an account and order individual items anytime.',
};

export default function CartPage() {
  return <CartPageClient />;
}
