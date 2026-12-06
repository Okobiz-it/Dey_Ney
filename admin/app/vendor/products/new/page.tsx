'use client';

import { PortalShell } from '@/components/PortalShell';
import { ProductForm } from '@/components/ProductForm';

export default function VendorNewProductPage() {
  return (
    <PortalShell portalKind="vendor">
      <div className="mx-auto max-w-4xl space-y-4">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">Create New Product Listing</h1>
          <p className="text-xs text-ink-secondary">
            Vendor listings are reviewed by marketplace administrators before becoming publicly visible.
          </p>
        </div>
        <ProductForm mode="vendor_create" />
      </div>
    </PortalShell>
  );
}
