'use client';

import { motion } from 'framer-motion';

export function HeroVectorBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Fine architectural graphite grid */}
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(248,249,250,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(248,249,250,0.14) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Ambient silver & slate light orbs */}
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.16, 0.28, 0.16] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#d5d6d7]/20 blur-3xl"
      />
      <motion.div
        animate={{ scale: [1, 1.08, 1], x: [0, 18, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-28 left-1/4 h-80 w-80 rounded-full bg-[#989a9e]/15 blur-3xl"
      />

      {/* Flowing architectural platinum vector curves */}
      <svg
        viewBox="0 0 1440 420"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-35"
      >
        <motion.path
          d="M-80 340 C 260 240, 520 420, 860 280 C 1120 175, 1300 220, 1520 120"
          stroke="url(#heroWaveSilver)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
          animate={{ pathOffset: [0, 1] }}
          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        />
        <motion.path
          d="M-60 390 C 310 290, 620 450, 960 320 C 1200 225, 1360 270, 1540 190"
          stroke="url(#heroWaveSlate)"
          strokeWidth="1.2"
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <defs>
          <linearGradient id="heroWaveSilver" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fafafa" stopOpacity="0" />
            <stop offset="45%" stopColor="#fafafa" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#989a9e" stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id="heroWaveSlate" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#d5d6d7" stopOpacity="0.12" />
            <stop offset="50%" stopColor="#f4f4f5" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#989a9e" stopOpacity="0.12" />
          </linearGradient>
        </defs>
      </svg>

      {/* Subtle rotating architectural ring left */}
      <motion.svg
        width="210"
        height="210"
        viewBox="0 0 210 210"
        fill="none"
        animate={{ rotate: 360 }}
        transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
        className="absolute -left-16 top-6 opacity-20"
      >
        <circle cx="105" cy="105" r="96" stroke="#e5e5e6" strokeWidth="1" strokeDasharray="5 9" />
        <circle cx="105" cy="105" r="68" stroke="#989a9e" strokeWidth="1" strokeOpacity="0.6" />
        <rect
          x="78"
          y="78"
          width="54"
          height="54"
          rx="6"
          transform="rotate(45 105 105)"
          stroke="#fafafa"
          strokeWidth="1"
          strokeOpacity="0.4"
        />
      </motion.svg>

      {/* Floating geometric diamond accent */}
      <motion.svg
        width="56"
        height="56"
        viewBox="0 0 56 56"
        fill="none"
        animate={{ y: [0, -10, 0], rotate: [0, 8, 0] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-[48%] top-8 hidden opacity-30 lg:block"
      >
        <path d="M28 4 L52 28 L28 52 L4 28 Z" stroke="#e5e5e6" strokeWidth="1.5" />
        <path d="M28 14 L42 28 L28 42 L14 28 Z" fill="#fafafa" fillOpacity="0.14" />
      </motion.svg>

      {/* Floating dotted cluster */}
      <motion.svg
        width="96"
        height="64"
        viewBox="0 0 96 64"
        fill="none"
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-8 left-[44%] hidden opacity-25 lg:block"
      >
        {Array.from({ length: 18 }).map((_, idx) => {
          const col = idx % 6;
          const row = Math.floor(idx / 6);
          return (
            <circle
              key={idx}
              cx={8 + col * 16}
              cy={10 + row * 18}
              r="2"
              fill={idx % 3 === 0 ? '#fafafa' : '#989a9e'}
            />
          );
        })}
      </motion.svg>
    </div>
  );
}
