import React from 'react';

export function EmptySearchIllustration({ className = 'mx-auto h-36 w-48' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="110" cy="132" rx="76" ry="10" fill="#e5e5e6" />
      <rect x="46" y="24" width="112" height="88" rx="4" fill="#fafafa" stroke="#d5d6d7" strokeWidth="2" />
      <rect x="62" y="42" width="52" height="8" rx="2" fill="#d5d6d7" />
      <rect x="62" y="58" width="80" height="8" rx="2" fill="#f4f4f5" />
      <rect x="62" y="74" width="66" height="8" rx="2" fill="#f4f4f5" />
      <circle cx="152" cy="86" r="24" fill="#f4f4f5" stroke="#19191a" strokeWidth="3" />
      <path d="M170 104L185 119" stroke="#545659" strokeWidth="5" strokeLinecap="round" />
      <path d="M144 86H160M152 78V94" stroke="#19191a" strokeWidth="2.5" strokeLinecap="round" transform="rotate(45 152 86)" />
    </svg>
  );
}
