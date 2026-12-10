import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { API_BASE_URL, ApiEnvelope } from '@/lib/api';
import { CategoryItem, ProductItem } from '@/types/marketplace';
import { CatalogBrowser } from '@/components/CatalogBrowser';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

function readParam(params: RawSearchParams, key: string): string {
  const val = params[key];
  return Array.isArray(val) ? val[0] || '' : val || '';
}

async function fetchInitialCatalog(params: RawSearchParams): Promise<{
  categories: CategoryItem[];
  productsPage: ApiEnvelope<ProductItem[]> | null;
}> {
  const q = readParam(params, 'q');
  const category = readParam(params, 'category');
  const division = readParam(params, 'division');
  const district = readParam(params, 'district');
  const availability = readParam(params, 'availability');
  const priceType = readParam(params, 'priceType');
  const ownershipType = readParam(params, 'ownershipType');
  const condition = readParam(params, 'condition');
  const listingType = readParam(params, 'listingType');
  const deliveryAvailable = readParam(params, 'deliveryAvailable');
  const minPrice = readParam(params, 'minPrice');
  const maxPrice = readParam(params, 'maxPrice');
  const sort = readParam(params, 'sort') || 'popularity';

  const query = new URLSearchParams({
    ...(q ? { q } : {}),
    ...(category ? { category } : {}),
    ...(division ? { division } : {}),
    ...(district ? { district } : {}),
    ...(availability ? { availability } : {}),
    ...(priceType ? { priceType } : {}),
    ...(ownershipType ? { ownershipType } : {}),
    ...(condition ? { condition } : {}),
    ...(listingType ? { listingType } : {}),
    ...(deliveryAvailable === 'true' ? { deliveryAvailable: 'true' } : {}),
    ...(minPrice ? { minPrice } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    sort,
    limit: '20',
    page: '1',
  });

  try {
    const cookieStore = await cookies();
    const vidCookie = cookieStore.get('bh_vid')?.value;
    const forwardHeaders: HeadersInit = vidCookie ? { cookie: `bh_vid=${vidCookie}` } : {};

    const [catRes, prodRes] = await Promise.all([
      fetch(`${API_BASE_URL}/categories`, { cache: 'no-store' }),
      fetch(`${API_BASE_URL}/products/public?${query.toString()}`, {
        cache: 'no-store',
        headers: forwardHeaders,
      }),
    ]);

    const catJson = catRes.ok ? await catRes.json().catch(() => null) : null;
    const prodJson = prodRes.ok ? await prodRes.json().catch(() => null) : null;

    return {
      categories: catJson?.data?.categories || [],
      productsPage: prodJson?.success ? (prodJson as ApiEnvelope<ProductItem[]>) : null,
    };
  } catch {
    return { categories: [], productsPage: null };
  }
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolvedParams = await searchParams;
  const { categories, productsPage } = await fetchInitialCatalog(resolvedParams);

  return (
    <Suspense
      fallback={
        <div className="min-h-[75vh] space-y-5">
          <div className="h-20 animate-pulse rounded-lg border border-border bg-surface" />
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="hidden h-[560px] animate-pulse rounded-lg border border-border bg-surface lg:col-span-3 lg:block" />
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-9 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-lg border border-border bg-surface"
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <CatalogBrowser
        basePath="/products"
        sourceSection="catalog"
        initialCategories={categories}
        initialProductsPage={productsPage}
      />
    </Suspense>
  );
}
