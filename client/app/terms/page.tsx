import type { Metadata } from 'next';
import TermsPageClient from '@/components/TermsPageClient';
import { API_BASE_URL } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description:
    'Terms and Conditions for DeyNey (deyney.com) — community marketplace rules, user responsibility, and legal disclaimer.',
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

export default async function TermsPage() {
  const initialContent = await fetchLegalPage('terms');
  return <TermsPageClient initialContent={initialContent} />;
}
