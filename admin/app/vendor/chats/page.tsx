'use client';

import { PortalShell } from '@/components/PortalShell';
import { PortalChatView } from '@/components/PortalChatView';

export default function VendorChatsPage() {
  return (
    <PortalShell portalKind="vendor">
      <PortalChatView heading="Customer Live Chats" />
    </PortalShell>
  );
}
