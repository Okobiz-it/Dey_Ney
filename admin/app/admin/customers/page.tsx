'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminCustomersRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/admin/sellers');
  }, [router]);
  return null;
}
