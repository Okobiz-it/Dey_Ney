import React from 'react';

export function PortalLogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true" className={className}>
      <rect width="44" height="44" rx="4" fill="#135D4F" />
      <path d="M22 6L38 22L22 38L6 22L22 6Z" stroke="#D99A4A" strokeOpacity="0.45" strokeWidth="1.4" />
      <path
        d="M15.5 15.5H28.5M25.5 15.5V28.5M25.5 18.5C21.2 19.8 18.2 21.8 17.5 23.6C19.8 25.5 22.8 26.8 25.5 27.6"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="15.5" cy="27.5" r="2.2" fill="#D99A4A" />
    </svg>
  );
}

export function PortalAuthArtwork({ variant = 'vendor' }: { variant?: 'vendor' | 'admin' }) {
  return (
    <svg viewBox="0 0 400 280" fill="none" aria-hidden="true" className="h-auto w-full max-w-[360px]">
      <circle cx="200" cy="140" r="120" fill="#FFFFFF" fillOpacity="0.06" />
      <path d="M200 20L320 140L200 260L80 140L200 20Z" stroke="#D99A4A" strokeOpacity="0.3" strokeWidth="1.5" />

      <rect x="52" y="54" width="296" height="172" rx="4" fill="#FFFFFF" />
      <rect x="52" y="54" width="296" height="36" rx="4" fill="#F7F6F1" />
      <circle cx="76" cy="72" r="5" fill="#135D4F" />
      <circle cx="92" cy="72" r="5" fill="#D99A4A" />
      <rect x="242" y="65" width="84" height="14" rx="4" fill={variant === 'admin' ? '#18231F' : '#135D4F'} />

      <rect x="74" y="156" width="22" height="44" rx="3" fill="#E5EFEA" />
      <rect x="106" y="138" width="22" height="62" rx="3" fill="#247C6B" />
      <rect x="138" y="122" width="22" height="78" rx="3" fill="#135D4F" />
      <rect x="170" y="144" width="22" height="56" rx="3" fill="#D99A4A" />
      <rect x="202" y="114" width="22" height="86" rx="3" fill="#135D4F" />

      <rect x="242" y="114" width="84" height="40" rx="4" fill="#F7F6F1" />
      <circle cx="260" cy="134" r="8" fill="#1F7A54" />
      <path d="M256.5 134L259 136.5L263.5 131.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="275" y="128" width="40" height="6" rx="2" fill="#18231F" />
      <rect x="275" y="139" width="28" height="5" rx="2" fill="#586560" fillOpacity="0.6" />

      <rect x="242" y="164" width="84" height="36" rx="4" fill="#FDF5E8" />
      <rect x="254" y="175" width="54" height="6" rx="2" fill="#B45309" />
      <rect x="254" y="186" width="38" height="5" rx="2" fill="#D99A4A" />
    </svg>
  );
}

export function DonutStatusChart({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90" role="img" aria-label="Catalog breakdown chart">
          <circle cx="55" cy="55" r={radius} fill="none" stroke="#EEF2EF" strokeWidth="14" />
          {total > 0 &&
            segments.map((seg) => {
              const fraction = seg.value / total;
              const dash = fraction * circumference;
              const offset = -cumulative * circumference;
              cumulative += fraction;
              if (seg.value === 0) return null;
              return (
                <circle
                  key={seg.label}
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold tabular-nums text-ink-primary">{total}</span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">Total</span>
        </div>
      </div>

      <ul className="flex-1 space-y-2 text-xs">
        {segments.map((seg) => (
          <li key={seg.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-ink-secondary">
              <span className="h-2.5 w-2.5 rounded" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
            <span className="font-bold tabular-nums text-ink-primary">{seg.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
