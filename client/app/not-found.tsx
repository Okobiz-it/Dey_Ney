import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto my-12 max-w-lg rounded-2xl border border-border bg-surface p-8 text-center">
      <h1 className="text-2xl font-bold text-ink-primary">Page Not Found</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        The product, category, or vendor page you requested could not be found or is no longer
        active.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-secondary"
      >
        Return to Marketplace
      </Link>
    </div>
  );
}
