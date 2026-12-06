'use client';

import Link from 'next/link';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { ADMIN_PORTAL_URL } from '@/lib/api';
import { useMarketplaceUi } from './Providers';

export function Footer() {
  const { openPrivacy } = useMarketplaceUi();

  return (
    <footer className="mt-16 border-t border-border bg-[#1E2936] text-sm text-slate-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <div className="inline-block rounded bg-white px-2.5 py-1.5">
            <img
              src="/images/deyney-logo.png"
              alt="DeyNey — Buy. Sell. Share. Care."
              className="h-8 w-auto object-contain"
            />
          </div>
          <p className="text-xs text-slate-300">
            Buy. Sell. Share. Care. A trusted Bangladeshi community marketplace across 64 districts.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Marketplace
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            <li>
              <Link href="/products" className="hover:text-white">
                Shop All Products
              </Link>
            </li>
            <li>
              <Link href="/products?listingType=deal" className="hover:text-white">
                Great Deals
              </Link>
            </li>
            <li>
              <Link href="/products?listingType=donate" className="hover:text-white">
                Give for Free
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Sell &amp; Manage
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            <li>
              <Link href="/sell" className="hover:text-white">
                Sell a Product (No Account Needed)
              </Link>
            </li>
            <li>
              <a
                href={`${ADMIN_PORTAL_URL}/admin/login`}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                Admin Login <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Privacy
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            <li>
              <button
                type="button"
                onClick={openPrivacy}
                className="inline-flex items-center gap-1.5 hover:text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Personalization
              </button>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-white">
                Privacy Notice
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 bg-[#151E28] py-3.5 text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} DeyNey &middot; Buy. Sell. Share. Care. &middot; BDT (৳)
      </div>
    </footer>
  );
}
