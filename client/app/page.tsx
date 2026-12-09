import { API_BASE_URL } from '@/lib/api';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { HomePageClient } from '@/components/HomePageClient';

export const dynamic = 'force-dynamic';

interface HomepageData {
  featuredProducts: ProductItem[];
  latestProducts: ProductItem[];
  greatDealsProducts: ProductItem[];
  popularProducts: ProductItem[];
  categories: CategoryItem[];
}

async function getHomepageData(): Promise<HomepageData | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/products/homepage`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data as HomepageData;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const data = await getHomepageData();

  return (
    <HomePageClient
      latestProducts={data?.latestProducts || []}
      featuredProducts={data?.featuredProducts || []}
      greatDealsProducts={data?.greatDealsProducts || []}
      categories={data?.categories || []}
    />
  );
}
