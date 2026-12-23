import type { Metadata } from 'next';
import { SellPreviewClient } from '@/components/sell/SellPreviewClient';

export const metadata: Metadata = {
  title: 'Product Preview | DeyNey',
  description: 'Preview how your product listing will appear on DeyNey once approved by admin.',
};

export default function SellPreviewPage() {
  return <SellPreviewClient />;
}
