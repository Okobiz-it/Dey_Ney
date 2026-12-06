'use client';

import { PortalShell } from '@/components/PortalShell';
import { usePortalAuth } from '@/components/Providers';

export default function VendorSettingsPage() {
  const { user, vendor } = usePortalAuth();

  return (
    <PortalShell portalKind="vendor">
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-xl font-bold text-ink-primary">Vendor Account Settings</h1>
        <div className="rounded-xl border border-border bg-surface p-6 text-sm space-y-3">
          <p><strong>Account Email:</strong> {user?.email}</p>
          <p><strong>Email Verified:</strong> {user?.emailVerified ? 'Yes' : 'Pending verification'}</p>
          <p><strong>Account Status:</strong> <span className="capitalize">{vendor?.status}</span></p>
          <p><strong>Public Store Slug:</strong> /vendors/{vendor?.slug}</p>
          <p className="text-xs text-ink-secondary pt-2">
            Role and account approval status are managed exclusively by marketplace administrators.
          </p>
        </div>
      </div>
    </PortalShell>
  );
}
