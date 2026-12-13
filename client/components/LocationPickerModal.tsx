'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, MapPin, Search, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { localizeDistrict, localizeDivision, useLanguage } from '@/lib/i18n';

function formatCompactCount(count: number): string {
  if (count >= 1_000_000) {
    const n = Math.floor((count / 1_000_000) * 10) / 10;
    return `${n % 1 === 0 ? n.toFixed(0) : n}M`;
  }
  if (count >= 100_000) {
    const n = Math.floor((count / 100_000) * 10) / 10;
    return `${n % 1 === 0 ? n.toFixed(0) : n}lakh`;
  }
  if (count >= 1_000) {
    const n = Math.floor((count / 1_000) * 10) / 10;
    return `${n % 1 === 0 ? n.toFixed(0) : n}k`;
  }
  return String(count);
}

interface DistrictEntry {
  district: string;
  count: number;
}

interface DivisionEntry {
  division: string;
  count: number;
  districts: DistrictEntry[];
}

interface LocationPickerModalProps {
  open: boolean;
  selectedDivision?: string;
  selectedDistrict: string;
  onSelect: (selection: { division: string; district: string }) => void;
  onClose: () => void;
}

export function LocationPickerModal({
  open,
  selectedDivision = '',
  selectedDistrict,
  onSelect,
  onClose,
}: LocationPickerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { lang, t } = useLanguage();
  const [filterText, setFilterText] = useState('');
  const [total, setTotal] = useState(0);
  const [divisions, setDivisions] = useState<DivisionEntry[]>([]);
  const [expandedDivs, setExpandedDivs] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      setFilterText('');
      setExpandedDivs({});
      setLoading(true);
      apiFetch<{ total: number; divisions?: DivisionEntry[] }>('/products/locations')
        .then((res) => {
          setTotal(res.data.total);
          const activeDivisions = (res.data.divisions || [])
            .map((div) => ({
              ...div,
              districts: div.districts.filter((d) => d.count > 0),
            }))
            .filter((div) => div.count > 0 && div.districts.length > 0);
          setDivisions(activeDivisions);
        })
        .catch(() => {
          setDivisions([]);
        })
        .finally(() => setLoading(false));
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, selectedDivision]);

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

  const filteredDivisions = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return divisions;
    return divisions
      .map((div) => {
        const divMatch =
          div.division.toLowerCase().includes(q) ||
          localizeDivision(div.division, 'bn').toLowerCase().includes(q);
        const matchingDistricts = div.districts.filter(
          (d) =>
            d.district.toLowerCase().includes(q) ||
            localizeDistrict(d.district, 'bn').toLowerCase().includes(q)
        );
        if (divMatch) return div;
        if (matchingDistricts.length > 0) return { ...div, districts: matchingDistricts };
        return null;
      })
      .filter((d): d is DivisionEntry => d !== null);
  }, [divisions, filterText]);

  const toggleDivision = (divName: string) => {
    setExpandedDivs((prev) => ({ ...prev, [divName]: !prev[divName] }));
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="w-[min(94vw,54rem)] rounded border border-border bg-surface p-0 text-ink-primary shadow-2xl"
    >
      {/* Top Header */}
      <div className="flex flex-col gap-2.5 border-b border-border bg-surface-warm px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
            <h1 id={titleId} className="truncate text-sm font-bold text-ink-primary">
              {t.locationModal.allBangladesh} &middot;{' '}
              <span className="text-ink-secondary">
                {formatCompactCount(total)}
                {t.locationModal.listingsSuffix}
              </span>
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="rounded p-1.5 text-ink-secondary hover:bg-surface hover:text-ink-primary sm:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary"
              aria-hidden="true"
            />
            <input
              type="search"
              autoFocus
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={t.locationModal.searchPlaceholder}
              aria-label="Filter locations"
              className="min-h-[36px] w-full rounded border border-border bg-surface pl-8 pr-3 text-xs focus:border-brand-primary focus:outline-none sm:w-56"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="hidden rounded p-1.5 text-ink-secondary hover:bg-surface hover:text-ink-primary sm:inline-flex"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Divisions -> Expandable Districts */}
      <div className="max-h-[70dvh] space-y-3 overflow-y-auto p-3.5 sm:max-h-[65vh] sm:p-5">
        <div>
          <button
            type="button"
            onClick={() => {
              onSelect({ division: '', district: '' });
              onClose();
            }}
            className={`inline-flex items-center gap-2 rounded border px-3.5 py-2 text-xs font-semibold transition-colors ${
              !selectedDivision && !selectedDistrict
                ? 'border-[#212529] bg-[#212529] text-[#F8F9FA]'
                : 'border-border bg-surface-warm text-ink-primary hover:border-[#495057]'
            }`}
          >
            {t.locationModal.allBangladesh} ({formatCompactCount(total)})
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-ink-secondary">{t.locationModal.loading}</p>
        ) : filteredDivisions.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-secondary">
            {filterText.trim()
              ? t.locationModal.noMatches
              : t.locationModal.noActiveLocations}
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredDivisions.map((div) => {
              const isExpanded =
                filterText.trim().length > 0 ? true : Boolean(expandedDivs[div.division]);
              const isDivSelected =
                selectedDivision.toLowerCase() === div.division.toLowerCase() && !selectedDistrict;
              const divDisplayName = localizeDivision(div.division, lang);

              return (
                <div
                  key={div.division}
                  className="overflow-hidden rounded border border-border bg-surface"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-warm/60 px-3 py-2.5 sm:flex-nowrap sm:px-3.5">
                    <button
                      type="button"
                      onClick={() => toggleDivision(div.division)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-xs font-bold text-ink-primary hover:text-brand-primary"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-brand-primary" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-ink-secondary" />
                        )}
                        <span className="truncate">
                          {divDisplayName} {t.locationModal.divisionSuffix}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-secondary">
                        {formatCompactCount(div.count)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSelect({ division: div.division, district: '' });
                        onClose();
                      }}
                      className={`shrink-0 rounded border px-2 py-1 text-[11px] font-semibold transition-colors sm:px-2.5 ${
                        isDivSelected
                          ? 'border-brand-primary bg-brand-primary text-white'
                          : 'border-border bg-surface text-brand-primary hover:border-brand-primary'
                      }`}
                    >
                      {t.locationModal.allInPrefix}
                      {divDisplayName}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="grid gap-2 border-t border-border p-3 sm:grid-cols-2 md:grid-cols-3">
                      {div.districts.map((loc) => {
                        const active =
                          selectedDistrict.toLowerCase() === loc.district.toLowerCase();
                        return (
                          <button
                            key={loc.district}
                            type="button"
                            onClick={() => {
                              onSelect({ division: div.division, district: loc.district });
                              onClose();
                            }}
                            className={`flex items-center justify-between rounded border px-3 py-2 text-left text-xs transition-colors ${
                              active
                                ? 'border-[#212529] bg-[#212529] font-bold text-[#F8F9FA]'
                                : 'border-border bg-background text-ink-primary hover:border-[#495057] hover:bg-surface-warm'
                            }`}
                          >
                            <span className="truncate font-semibold">
                              {localizeDistrict(loc.district, lang)}
                            </span>
                            <span
                              className={`ml-2 shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                                active
                                  ? 'bg-white/15 text-[#F8F9FA]'
                                  : 'bg-surface text-ink-secondary'
                              }`}
                            >
                              {formatCompactCount(loc.count)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </dialog>
  );
}
