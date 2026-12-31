import type { Metadata } from 'next';
import PrivacyPageClient from '@/components/PrivacyPageClient';
import { API_BASE_URL } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'DeyNey Privacy Policy — how we collect, use, and protect your data.',
};

async function fetchLegalPage(slug: 'privacy' | 'terms') {
  try {
    const res = await fetch(`${API_BASE_URL}/legal/${slug}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export default async function PrivacyPolicyPage() {
  const initialContent = await fetchLegalPage('privacy');
  return <PrivacyPageClient initialContent={initialContent} />;
}
