import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { API_BASE_URL, resolveAssetUrl } from '@/lib/api';
import { ProductItem, VendorSummary } from '@/types/marketplace';
import { ProductCard } from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

async function getVendorBySlug(slug: string): Promise<{
  vendor: VendorSummary;
  products: ProductItem[];
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/vendors/slug/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getVendorBySlug(slug);
  if (!data) return { title: 'Vendor Not Found' };
  return {
    title: data.vendor.businessName,
    description:
      data.vendor.description ||
      `Explore approved products from ${data.vendor.businessName} in ${data.vendor.district || 'Bangladesh'}.`,
    alternates: { canonical: `/vendors/${data.vendor.slug}` },
  };
}

export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getVendorBySlug(slug);
  if (!data) notFound();

  const { vendor, products } = data;

  return (
    <div className="space-y-10">
      <section className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
        <div className="hero-canvas h-24 w-full" />
        <div className="px-4 pb-5 sm:px-8 sm:pb-7">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
            <img
              src={resolveAssetUrl(vendor.logoUrl)}
              alt={vendor.businessName}
              className="h-20 w-20 shrink-0 rounded-2xl border-4 border-surface bg-surface-warm object-cover shadow-md sm:h-24 sm:w-24"
            />
            <div className="flex-1 space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-ink-primary sm:text-3xl">
                  {vendor.businessName}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-warm px-3 py-0.5 text-xs font-semibold text-ink-primary">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified Vendor
                </span>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
                  {vendor.area ? `${vendor.area}, ` : ''}
                  {vendor.district || 'Bangladesh'}
                  {vendor.address ? ` — ${vendor.address}` : ''}
                </span>
                {vendor.businessHours && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                    {vendor.businessHours}
                  </span>
                )}
              </div>
            </div>
          </div>

          {vendor.description && (
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-secondary">
              {vendor.description}
            </p>
          )}

          {vendor.showPublicContact !== false &&
            (vendor.publicContactPhone || vendor.publicContactEmail) && (
              <div className="mt-4 flex flex-wrap gap-2.5">
                {vendor.publicContactPhone && (
                  <a
                    href={`tel:${vendor.publicContactPhone}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-warm px-4 py-1.5 text-xs font-semibold text-ink-primary hover:border-brand-primary"
                  >
                    <Phone className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                    {vendor.publicContactPhone}
                  </a>
                )}
                {vendor.publicContactEmail && (
                  <a
                    href={`mailto:${vendor.publicContactEmail}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-warm px-4 py-1.5 text-xs font-semibold text-ink-primary hover:border-brand-primary"
                  >
                    <Mail className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                    {vendor.publicContactEmail}
                  </a>
                )}
              </div>
            )}
        </div>
      </section>

      <section aria-labelledby="vendor-listings-heading">
        <h2 id="vendor-listings-heading" className="mb-5 text-xl font-bold text-ink-primary">
          Approved Listings ({products.length})
        </h2>
        {products.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-ink-secondary">
            This vendor currently has no published listings.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p, idx) => (
              <ProductCard key={p._id} product={p} index={idx} sourceSection="vendor_profile" />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
