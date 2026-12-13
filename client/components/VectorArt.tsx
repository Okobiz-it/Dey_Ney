import React from 'react';

export function EmptySearchIllustration({ className = 'mx-auto h-36 w-48' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="110" cy="132" rx="76" ry="10" fill="#DEE2E6" />
      <rect x="46" y="24" width="112" height="88" rx="4" fill="#F8F9FA" stroke="#CED4DA" strokeWidth="2" />
      <rect x="62" y="42" width="52" height="8" rx="2" fill="#CED4DA" />
      <rect x="62" y="58" width="80" height="8" rx="2" fill="#E9ECEF" />
      <rect x="62" y="74" width="66" height="8" rx="2" fill="#E9ECEF" />
      <circle cx="152" cy="86" r="24" fill="#E9ECEF" stroke="#212529" strokeWidth="3" />
      <path d="M170 104L185 119" stroke="#495057" strokeWidth="5" strokeLinecap="round" />
      <path d="M144 86H160M152 78V94" stroke="#212529" strokeWidth="2.5" strokeLinecap="round" transform="rotate(45 152 86)" />
    </svg>
  );
}
