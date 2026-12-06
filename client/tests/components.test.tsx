import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProductCard } from '@/components/ProductCard';
import { InquiryForm } from '@/components/InquiryForm';
import { formatBdtPrice, getAvailabilityLabel } from '@/lib/api';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('Client Marketplace UI & Formatting', () => {
  it('formats Bangladeshi Taka prices accurately for fixed, starting, and on_request', () => {
    expect(formatBdtPrice(12500, 'fixed')).toBe('৳12,500');
    expect(formatBdtPrice(9200, 'starting')).toBe('From ৳9,200');
    expect(formatBdtPrice(null, 'on_request')).toBe('Price on request');
  });

  it('renders ProductCard without image status strips and shows DNM badge for admin products', () => {
    const baseProduct = {
      _id: 'p1',
      title: '84-Count Jamdani Saree',
      slug: 'jamdani-saree',
      shortDescription: 'Handwoven in Rupganj',
      description: 'Full description',
      categoryId: { _id: 'c1', name: 'Handloom', slug: 'handloom' },
      vendorId: { _id: 'v1', businessName: 'Narayanganj Looms', slug: 'narayanganj-looms', district: 'Narayanganj' },
      ownershipType: 'vendor' as const,
      priceType: 'fixed' as const,
      price: 12500,
      currency: 'BDT' as const,
      images: [{ url: '/uploads/seed/test.webp', isMain: true }],
      availability: 'in_stock' as const,
      locationDistrict: 'Narayanganj',
    };

    const { rerender } = render(<ProductCard product={baseProduct} />);

    expect(screen.getByText('84-Count Jamdani Saree')).toBeInTheDocument();
    expect(screen.getByText('৳12,500')).toBeInTheDocument();
    expect(screen.getByText('Narayanganj Looms')).toBeInTheDocument();
    expect(screen.queryByText('In Stock')).not.toBeInTheDocument();
    expect(screen.queryByAltText('DeyNey Official')).not.toBeInTheDocument();
    expect(getAvailabilityLabel('made_to_order').label).toBe('Made to Order');

    rerender(<ProductCard product={{ ...baseProduct, ownershipType: 'admin' }} />);
    expect(screen.getByAltText('DeyNey Official')).toBeInTheDocument();
  });

  it('validates InquiryForm Bangladeshi phone numbers before submission', async () => {
    render(<InquiryForm productId="p1" productTitle="Jamdani Saree" />);

    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: 'Rahim' } });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Inquiry Without Account/i }));

    await waitFor(() => {
      expect(screen.getByText(/valid Bangladeshi mobile number/i)).toBeInTheDocument();
    });
  });
});
