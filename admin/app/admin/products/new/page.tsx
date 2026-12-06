'use client';

import { PortalShell } from '@/components/PortalShell';
import { ProductForm } from '@/components/ProductForm';

export default function AdminNewProductPage() {
  return (
    <PortalShell portalKind="admin">
      <div className="mx-auto max-w-4xl space-y-4">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">Publish Marketplace Product (Admin-Owned)</h1>
          <p className="text-xs text-ink-secondary">
            Admin-owned products are published directly without vendor assignment.
          </p>
        </div>
        <ProductForm mode="admin_create" />
      </div>
    </PortalShell>
  );
}
