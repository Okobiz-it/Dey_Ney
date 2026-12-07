'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
}

interface ScrollableSelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  buttonClassName?: string;
  ariaLabel?: string;
}

export function ScrollableSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = 'Select...',
  disabled = false,
  required = false,
  className = '',
  buttonClassName = '',
  ariaLabel,
}: ScrollableSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  // Group options if any option specifies `group`
  const grouped = useMemo(() => {
    const groups: { name: string | null; items: SelectOption[] }[] = [];
    for (const opt of options) {
      const gName = opt.group || null;
      const last = groups[groups.length - 1];
      if (!last || last.name !== gName) {
        groups.push({ name: gName, items: [opt] });
      } else {
        last.items.push(opt);
      }
    }
    return groups;
  }, [options]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => undefined}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded border border-border bg-background px-3 text-left text-sm text-ink-primary transition-colors hover:border-brand-primary/60 focus:border-brand-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${buttonClassName}`}
      >
        <span className={`truncate ${selectedOption ? 'text-ink-primary' : 'text-ink-secondary'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-ink-secondary transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[188px] overflow-y-auto rounded border border-border bg-surface py-1 shadow-xl"
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-ink-secondary">No options</div>
          ) : (
            grouped.map((grp, gIdx) => (
              <div key={`${grp.name || 'ungrouped'}-${gIdx}`}>
                {grp.name && (
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-secondary bg-surface-warm/60">
                    {grp.name}
                  </div>
                )}
                {grp.items.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={`${opt.value}-${opt.label}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onValueChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-emerald-50 font-bold text-brand-primary'
                          : 'text-ink-primary hover:bg-surface-warm'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-brand-primary" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
