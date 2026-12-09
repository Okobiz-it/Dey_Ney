import React from 'react';

export function BrandLogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden="true" className={className}>
      <rect width="44" height="44" rx="4" fill="url(#bhLogoGrad)" />
      <path
        d="M22 6L38 22L22 38L6 22L22 6Z"
        stroke="#D99A4A"
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />
      <path
        d="M22 11L33 22L22 33L11 22L22 11Z"
        fill="#FFFFFF"
        fillOpacity="0.08"
      />
      <path
        d="M15.5 15.5H28.5M25.5 15.5V28.5M25.5 18.5C21.2 19.8 18.2 21.8 17.5 23.6C19.8 25.5 22.8 26.8 25.5 27.6"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="15.5" cy="27.5" r="2.2" fill="#D99A4A" />
      <defs>
        <linearGradient id="bhLogoGrad" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#135D4F" />
          <stop offset="1" stopColor="#0B3B32" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function HeroMarketplaceScene() {
  return (
    <div className="relative mx-auto w-full max-w-[460px] select-none">
      <svg viewBox="0 0 500 380" fill="none" aria-hidden="true" className="h-auto w-full drop-shadow-2xl">
        <circle cx="255" cy="190" r="155" fill="url(#heroGlow)" />
        <circle cx="255" cy="190" r="134" stroke="#D99A4A" strokeOpacity="0.3" strokeDasharray="6 6" strokeWidth="1.5" />
        <path
          d="M255 34L411 190L255 346L99 190L255 34Z"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="1.5"
        />

        {/* Central Storefront Showcase Card (4px crisp corners) */}
        <g>
          <rect x="125" y="68" width="260" height="244" rx="4" fill="#FFFFFF" />
          <rect x="125" y="68" width="260" height="244" rx="4" stroke="#E2E8E3" strokeWidth="1.5" />

          <rect x="125" y="68" width="260" height="42" rx="4" fill="#F7F6F1" />
          <circle cx="148" cy="89" r="4.5" fill="#135D4F" />
          <circle cx="163" cy="89" r="4.5" fill="#D99A4A" />
          <circle cx="178" cy="89" r="4.5" fill="#247C6B" />
          <rect x="282" y="82" width="84" height="14" rx="4" fill="#E5EFEA" />
          <rect x="292" y="86" width="54" height="6" rx="2" fill="#135D4F" />

          {/* Illustrated Product Graphic */}
          <rect x="145" y="124" width="220" height="112" rx="4" fill="url(#cardCanvas)" />
          <path d="M188 182C188 158 205 144 224 144C243 144 260 158 260 182V218H188V182Z" fill="#135D4F" fillOpacity="0.15" />
          <path d="M214 150L228 164L214 178L200 164L214 150Z" fill="#D99A4A" />
          <path d="M224 178L240 194L224 210L208 194L224 178Z" stroke="#135D4F" strokeWidth="2.5" />
          <rect x="275" y="144" width="72" height="10" rx="3" fill="#135D4F" fillOpacity="0.85" />
          <rect x="275" y="162" width="56" height="8" rx="2" fill="#68746F" fillOpacity="0.45" />
          <rect x="275" y="182" width="68" height="24" rx="4" fill="#135D4F" />
          <text x="309" y="198" fill="#FFFFFF" fontSize="11" fontWeight="700" textAnchor="middle" fontFamily="system-ui, sans-serif">৳12,500</text>

          {/* Bottom Spec Bars */}
          <rect x="145" y="250" width="98" height="44" rx="4" fill="#F7F6F1" />
          <rect x="157" y="262" width="46" height="6" rx="2" fill="#68746F" fillOpacity="0.5" />
          <rect x="157" y="274" width="70" height="8" rx="2" fill="#1D2925" />

          <rect x="255" y="250" width="110" height="44" rx="4" fill="#E8F3EE" />
          <circle cx="273" cy="272" r="8" fill="#1F7A54" />
          <path d="M269.5 272L272 274.5L276.8 269.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="287" y="268" width="64" height="8" rx="2" fill="#135D4F" />
        </g>

        {/* Floating Left Card: Artisan Craft & Specs */}
        <g className="float-slow">
          <rect x="24" y="128" width="138" height="66" rx="4" fill="#FFFFFF" />
          <rect x="24" y="128" width="138" height="66" rx="4" stroke="#D99A4A" strokeOpacity="0.6" strokeWidth="1.5" />
          <rect x="36" y="142" width="24" height="24" rx="4" fill="#FDF5E8" />
          <path d="M48 147L54 154L48 161L42 154L48 147Z" fill="#D99A4A" />
          <rect x="68" y="144" width="76" height="7" rx="2" fill="#1D2925" />
          <rect x="68" y="157" width="54" height="6" rx="2" fill="#68746F" fillOpacity="0.55" />
          <rect x="36" y="174" width="108" height="8" rx="2" fill="#E8F3EE" />
        </g>

        {/* Floating Right Card: District / Verification Badge */}
        <g className="float-slow-alt">
          <rect x="336" y="236" width="144" height="72" rx="4" fill="#0B3B32" />
          <rect x="336" y="236" width="144" height="72" rx="4" stroke="#247C6B" strokeWidth="1.5" />
          <rect x="350" y="250" width="24" height="24" rx="4" fill="#D99A4A" />
          <path d="M362 255C359.5 255 357.5 257 357.5 259.5C357.5 263 362 268 362 268C362 268 366.5 263 366.5 259.5C366.5 257 364.5 255 362 255Z" fill="#FFFFFF" />
          <rect x="382" y="254" width="78" height="7" rx="2" fill="#FFFFFF" />
          <rect x="382" y="266" width="60" height="6" rx="2" fill="#A7D3C7" />
          <rect x="350" y="284" width="112" height="10" rx="2" fill="#1C705F" />
        </g>

        <defs>
          <radialGradient id="heroGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(255 190) rotate(90) scale(155)">
            <stop stopColor="#247C6B" stopOpacity="0.45" />
            <stop offset="1" stopColor="#135D4F" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cardCanvas" x1="145" y1="124" x2="365" y2="236" gradientUnits="userSpaceOnUse">
            <stop stopColor="#EEF5F1" />
            <stop offset="1" stopColor="#FBF6EC" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export function CategoryVectorIcon({ slug, className = 'h-12 w-12' }: { slug: string; className?: string }) {
  const s = slug.toLowerCase();
  if (s.includes('handloom') || s.includes('fashion') || s.includes('jamdani')) {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className={className}>
        <rect width="56" height="56" rx="4" fill="#E9F3EE" />
        <path d="M28 12L42 26L28 40L14 26L28 12Z" stroke="#135D4F" strokeWidth="2.2" fill="#FFFFFF" />
        <path d="M28 18L36 26L28 34L20 26L28 18Z" fill="#D99A4A" fillOpacity="0.85" />
        <path d="M12 44H44" stroke="#135D4F" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (s.includes('electronic') || s.includes('solar') || s.includes('gadget')) {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className={className}>
        <rect width="56" height="56" rx="4" fill="#EAF2F6" />
        <rect x="14" y="15" width="28" height="20" rx="3" fill="#FFFFFF" stroke="#135D4F" strokeWidth="2.2" />
        <path d="M29 19L24 26H29L27 32L33 24H28L29 19Z" fill="#D99A4A" />
        <path d="M22 41H34M28 35V41" stroke="#135D4F" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (s.includes('home') || s.includes('craft') || s.includes('jute')) {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className={className}>
        <rect width="56" height="56" rx="4" fill="#FBF4E7" />
        <path d="M16 24H40L37 41H19L16 24Z" fill="#FFFFFF" stroke="#B45309" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M22 24C22 18.5 24.5 15 28 15C31.5 15 34 18.5 34 24" stroke="#135D4F" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M19 31H37M20 36H36" stroke="#D99A4A" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (s.includes('agro') || s.includes('food') || s.includes('honey')) {
    return (
      <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className={className}>
        <rect width="56" height="56" rx="4" fill="#EEF6EC" />
        <path d="M28 41C28 41 16 34 16 23C16 17 21 13 28 13C35 13 40 17 40 23C40 34 28 41 28 41Z" fill="#FFFFFF" stroke="#1F7A54" strokeWidth="2.2" />
        <path d="M28 18V37M28 26L34 21M28 31L22 26" stroke="#D99A4A" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className={className}>
      <rect width="56" height="56" rx="4" fill="#EEF2F3" />
      <circle cx="28" cy="28" r="11" fill="#FFFFFF" stroke="#135D4F" strokeWidth="2.2" />
      <circle cx="28" cy="28" r="4.5" fill="#D99A4A" />
      <path d="M28 12V16M28 40V44M12 28H16M40 28H44" stroke="#135D4F" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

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

export function SellerJoinIllustration({ className = 'h-40 w-full max-w-[260px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 170" fill="none" aria-hidden="true" className={className}>
      <rect x="20" y="18" width="240" height="134" rx="4" fill="#FFFFFF" fillOpacity="0.1" stroke="#FFFFFF" strokeOpacity="0.22" />
      <rect x="48" y="40" width="184" height="90" rx="4" fill="#FFFFFF" />
      <rect x="48" y="40" width="184" height="24" rx="4" fill="#D99A4A" />
      <circle cx="88" cy="96" r="16" fill="#E8F3EE" />
      <path d="M81 96L86 101L95 91" stroke="#135D4F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="116" y="84" width="92" height="9" rx="2" fill="#1D2925" />
      <rect x="116" y="100" width="68" height="7" rx="2" fill="#68746F" fillOpacity="0.55" />
    </svg>
  );
}
