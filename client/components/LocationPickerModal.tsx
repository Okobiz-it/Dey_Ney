'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronRight, MapPin, Search, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface LocationEntry {
  district: string;
  count: number;
}

interface LocationPickerModalProps {
  open: boolean;
  selectedDistrict: string;
  onSelect: (district: string) => void;
  onClose: () => void;
}

export function LocationPickerModal({
  open,
  selectedDistrict,
  onSelect,
  onClose,
}: LocationPickerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [filterText, setFilterText] = useState('');
  const [total, setTotal] = useState(0);
  const [locations, setLocations] = useState<LocationEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      setFilterText('');
      setLoading(true);
      apiFetch<{ total: number; locations: LocationEntry[] }>('/products/locations')
        .then((res) => {
          setTotal(res.data.total);
          setLocations(res.data.locations);
        })
        .catch(() => undefined)
        .finally(() => setLoading(false));
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) onClose();
      pressedOutside = false;
    };
    const onCloseEvent = () => {
      dialog.returnValue = '';
      onClose();
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    dialog.addEventListener('close', onCloseEvent);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
      dialog.removeEventListener('close', onCloseEvent);
    };
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter((l) => l.district.toLowerCase().includes(q));
  }, [locations, filterText]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-[min(94vw,54rem)] rounded border border-border bg-surface p-0 text-ink-primary shadow-2xl"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-warm px-5 py-4">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          <h1 id={titleId} className="text-sm font-bold text-ink-primary">
            All Bangladesh &middot; <span className="text-ink-secondary">{total} listings</span>
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary"
              aria-hidden="true"
            />
            <input
              type="search"
              autoFocus
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Find city or district..."
              aria-label="Filter locations"
              className="min-h-[36px] w-56 rounded border border-border bg-surface pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="rounded p-1.5 text-ink-secondary hover:bg-surface hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Locations Grid */}
      <div className="max-h-[60vh] overflow-y-auto p-5">
        <div className="mb-3">
          <button
            type="button"
            onClick={() => {
              onSelect('');
              onClose();
            }}
            className={`inline-flex items-center gap-2 rounded border px-3.5 py-2 text-xs font-semibold transition-colors ${
              !selectedDistrict
                ? 'border-brand-primary bg-emerald-50 text-brand-primary'
                : 'border-border bg-surface-warm text-ink-primary hover:border-brand-primary'
            }`}
          >
            All Bangladesh ({total})
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-ink-secondary">Loading available locations...</p>
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-secondary">
            No matching districts found.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
            {filtered.map((loc) => {
              const active = selectedDistrict.toLowerCase() === loc.district.toLowerCase();
              return (
                <button
                  key={loc.district}
                  type="button"
                  onClick={() => {
                    onSelect(loc.district);
                    onClose();
                  }}
                  className={`flex items-center justify-between rounded border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    active
                      ? 'border-brand-primary bg-emerald-50 font-bold text-brand-primary'
                      : 'border-border bg-surface text-ink-primary hover:border-brand-primary hover:bg-surface-warm'
                  }`}
                >
                  <span className="truncate">
                    <span className="font-semibold">{loc.district}</span>
                    <span className="ml-1.5 text-ink-secondary">&middot; {loc.count}</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </dialog>
  );
}
