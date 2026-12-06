'use client';

import { useEffect, useState } from 'react';
import { PortalShell } from '@/components/PortalShell';
import { BD_DISTRICTS, portalFetch } from '@/lib/api';

export default function VendorProfilePage() {
  const [form, setForm] = useState<any>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    portalFetch('/vendors/me').then((r) => setForm(r.data)).catch(() => undefined);
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await portalFetch('/vendors/me', {
        method: 'PATCH',
        body: JSON.stringify({
          businessName: form.businessName,
          contactPerson: form.contactPerson,
          phone: form.phone,
          district: form.district,
          area: form.area,
          address: form.address,
          description: form.description,
          publicContactPhone: form.publicContactPhone,
          publicContactEmail: form.publicContactEmail,
          whatsapp: form.whatsapp,
          businessHours: form.businessHours,
          showPublicContact: form.showPublicContact,
        }),
      });
      setMsg('Store profile updated successfully.');
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  return (
    <PortalShell portalKind="vendor">
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-xl font-bold text-ink-primary">Store Profile</h1>
        {!form ? (
          <p className="text-sm text-ink-secondary">Loading store profile...</p>
        ) : (
          <form onSubmit={save} className="space-y-4 rounded-xl border border-border bg-surface p-6 text-sm">
            {msg && <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}
            {err && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{err}</div>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Business Name</label>
                <input
                  value={form.businessName || ''}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Contact Person</label>
                <input
                  value={form.contactPerson || ''}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold">District</label>
                <select
                  value={form.district || 'Dhaka'}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold">Area</label>
                <input
                  value={form.area || ''}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Business Hours</label>
                <input
                  value={form.businessHours || ''}
                  onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
                  placeholder="Sat–Thu 10AM–8PM"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold">Full Address</label>
              <input
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold">Store Description</label>
              <textarea
                rows={3}
                value={form.description || ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full rounded-lg border border-border bg-background p-3"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Public Contact Phone</label>
                <input
                  value={form.publicContactPhone || ''}
                  onChange={(e) => setForm({ ...form, publicContactPhone: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Public Contact Email</label>
                <input
                  type="email"
                  value={form.publicContactEmail || ''}
                  onChange={(e) => setForm({ ...form, publicContactEmail: e.target.value })}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={Boolean(form.showPublicContact)}
                onChange={(e) => setForm({ ...form, showPublicContact: e.target.checked })}
                className="h-4 w-4 accent-brand-primary"
              />
              Display public phone/email on my product and vendor pages
            </label>

            <div className="pt-2">
              <button
                type="submit"
                className="rounded-lg bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-secondary"
              >
                Save Store Profile
              </button>
            </div>
          </form>
        )}
      </div>
    </PortalShell>
  );
}
