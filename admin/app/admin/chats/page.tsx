'use client';

import { PortalShell } from '@/components/PortalShell';
import { PortalChatView } from '@/components/PortalChatView';

export default function AdminChatsPage() {
  return (
    <PortalShell portalKind="admin">
      <PortalChatView heading="Marketplace Live Chat Oversight" />
    </PortalShell>
  );
}
