import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { PrivacyDialog } from '@/components/PrivacyDialog';
import { LiveChatWidget } from '@/components/LiveChatWidget';
import { API_BASE_URL } from '@/lib/api';
import { CategoryItem } from '@/types/marketplace';

const SITE_ORIGIN = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : 'http://localhost:3000';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: {
    default: 'DeyNey | Buy. Sell. Share. Care.',
    template: '%s | DeyNey',
  },
  description:
    'DeyNey — কিনুন, বেচুন, শেয়ার করুন, যত্ন নিন। A Bangladeshi community marketplace to buy, sell, discover great deals, and donate freely across 64 districts.',
  metadataBase: new URL(SITE_ORIGIN),
  icons: {
    icon: '/images/deyney-icon.png',
    apple: '/images/deyney-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_BD',
    siteName: 'DeyNey',
  },
};

async function fetchNavCategories(): Promise<CategoryItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/categories`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const json = await res.json();
    return json?.data?.categories || [];
  } catch {
    return [];
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [categories, cookieStore] = await Promise.all([fetchNavCategories(), cookies()]);
  const initialLang = cookieStore.get('deyney_lang')?.value === 'en' ? 'en' : 'bn';

  return (
    <html lang={initialLang}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@300;400;500;600;700&family=Noto+Sans+Bengali:wght@100..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <Providers initialLang={initialLang}>
          <Header categories={categories} />
          <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 pb-6 pt-3">
            {children}
          </main>
          <Footer />
          <MobileBottomNav />
          <PrivacyDialog />
          <LiveChatWidget />
        </Providers>
      </body>
    </html>
  );
}
