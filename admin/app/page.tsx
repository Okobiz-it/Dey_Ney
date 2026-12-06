import Link from 'next/link';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { PortalAuthArtwork } from '@/components/PortalArt';

export default function PortalGatewayPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 px-4 py-12 lg:grid-cols-12">
        {/* Left Brand Showcase */}
        <div className="portal-auth-bg portal-animate-in flex flex-col justify-between rounded p-8 text-white shadow-xl lg:col-span-5 lg:p-10">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded bg-white p-1.5">
                <img src="/images/deyney-icon.png" alt="DeyNey" className="h-8 w-8 object-contain" />
              </span>
              <div>
                <span className="block text-xl font-extrabold tracking-tight">DeyNey</span>
                <span className="block text-xs font-medium text-amber-300">Admin Control Portal</span>
              </div>
            </div>

            <h1 className="mt-8 text-2xl font-bold leading-snug sm:text-3xl">
              Manage Community Listings, Official Inventory, Live Chats &amp; Couriers
            </h1>
            <p className="mt-3 text-sm text-emerald-100/85">
              Central administration workspace for DeyNey — Buy. Sell. Share. Care.
            </p>
          </div>

          <div className="my-8 flex justify-center">
            <PortalAuthArtwork variant="admin" />
          </div>

          <ul className="space-y-2 text-xs text-emerald-100/90">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              Detailed listing approval with automatic 2-month expiry
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              Admin-only real-time Socket.IO customer live chat
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              Accurate inventory tracking &amp; Steadfast/Pathao courier integration
            </li>
          </ul>
        </div>

        {/* Right Entry Card */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded border border-border bg-surface p-7 shadow-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded bg-ink-primary text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-bold text-ink-primary">Administrator Sign In</h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Review submitted products in full detail, manage DeyNey official inventory, chat with visitors, and dispatch Steadfast or Pathao deliveries.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/admin/login"
                className="inline-flex min-h-[42px] items-center gap-2 rounded bg-brand-primary px-6 text-xs font-bold text-white hover:bg-brand-secondary"
              >
                Sign In to Admin Panel
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href={process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000'}
                className="inline-flex min-h-[42px] items-center rounded border border-border bg-surface-warm px-5 text-xs font-bold text-ink-primary hover:border-brand-primary"
              >
                Visit DeyNey Storefront
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
