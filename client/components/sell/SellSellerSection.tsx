'use client';

import { BD_DIVISIONS, BD_DIVISION_NAMES } from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';
import { ScrollableSelect } from '@/components/ScrollableSelect';

export function SellSellerSection(props: {
  sellerName: string;
  setSellerName: (v: string) => void;
  sellerMobile: string;
  setSellerMobile: (v: string) => void;
  sellerWhatsapp: string;
  setSellerWhatsapp: (v: string) => void;
  sellerEmail: string;
  setSellerEmail: (v: string) => void;
  locationDivision: string;
  setLocationDivision: (v: string) => void;
  locationDistrict: string;
  setLocationDistrict: (v: string) => void;
  districtOptions: string[];
  streetAddress: string;
  setStreetAddress: (v: string) => void;
}) {
  const {
    sellerName,
    setSellerName,
    sellerMobile,
    setSellerMobile,
    sellerWhatsapp,
    setSellerWhatsapp,
    sellerEmail,
    setSellerEmail,
    locationDivision,
    setLocationDivision,
    locationDistrict,
    setLocationDistrict,
    districtOptions,
    streetAddress,
    setStreetAddress,
  } = props;
  const { lang, t } = useLanguage();

  return (
          <section className="space-y-4 rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
            <h2 className="border-b border-border pb-2.5 text-base font-bold text-ink-primary">
              {t.sell.step1}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sell-name" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.nameLabel}
                </label>
                <input
                  id="sell-name"
                  type="text"
                  required
                  placeholder={t.sell.namePlaceholder}
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-mobile" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.mobileLabel}
                </label>
                <input
                  id="sell-mobile"
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={sellerMobile}
                  onChange={(e) => setSellerMobile(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-whatsapp" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.whatsappLabel}
                </label>
                <input
                  id="sell-whatsapp"
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={sellerWhatsapp}
                  onChange={(e) => setSellerWhatsapp(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="sell-email" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.emailLabel}
                </label>
                <input
                  id="sell-email"
                  type="email"
                  placeholder="you@example.com"
                  value={sellerEmail}
                  onChange={(e) => setSellerEmail(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
              <div>
                <label htmlFor="sell-division" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.divisionLabel}
                </label>
                <ScrollableSelect
                  id="sell-division"
                  value={locationDivision}
                  onValueChange={(nextDiv) => {
                    setLocationDivision(nextDiv);
                    const firstDist = (BD_DIVISIONS[nextDiv] || ['Dhaka'])[0];
                    setLocationDistrict(firstDist);
                  }}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-background text-sm"
                  options={BD_DIVISION_NAMES.map((div) => ({
                    value: div,
                    label: localizeDivision(div, lang),
                  }))}
                />
              </div>

              <div>
                <label htmlFor="sell-district" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.districtLabel}
                </label>
                <ScrollableSelect
                  id="sell-district"
                  value={locationDistrict}
                  onValueChange={setLocationDistrict}
                  className="mt-1"
                  buttonClassName="min-h-[40px] bg-background text-sm"
                  options={(BD_DIVISIONS[locationDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                    value: d,
                    label: localizeDistrict(d, lang),
                  }))}
                />
              </div>

              <div>
                <label htmlFor="sell-street" className="block text-xs font-semibold text-ink-primary">
                  {t.sell.streetLabel}
                </label>
                <input
                  id="sell-street"
                  type="text"
                  placeholder={t.sell.streetPlaceholder}
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>
  );
}
