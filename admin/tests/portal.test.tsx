import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { formatBdt } from '@/lib/api';
import VendorLoginPage from '@/app/vendor/login/page';
import { Providers } from '@/components/Providers';

vi.stubGlobal(
  'fetch',
  vi.fn().mockResolvedValue({
    ok: false,
    status: 401,
    json: async () => ({ success: false }),
  })
);

afterEach(() => {
  cleanup();
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/vendor/login',
}));

describe('Vendor & Admin Portal Components', () => {
  it('formats BDT currency values for portal tables', () => {
    expect(formatBdt(18000, 'fixed')).toBe('৳18,000');
    expect(formatBdt(null, 'on_request')).toBe('Price on request');
  });

  it('renders VendorLoginPage with accessible labels and submit action', () => {
    render(
      <Providers>
        <VendorLoginPage />
      </Providers>
    );
    expect(screen.getByRole('heading', { name: /Vendor Portal Sign In/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In as Vendor/i })).toBeInTheDocument();
  });
});
