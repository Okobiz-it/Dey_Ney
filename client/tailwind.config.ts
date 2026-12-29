import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './features/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    borderRadius: {
      none: '0px',
      sm: '4px',
      DEFAULT: '4px',
      md: '4px',
      lg: '4px',
      xl: '4px',
      '2xl': '4px',
      '3xl': '4px',
      full: '4px',
    },
    extend: {
      colors: {
        'mountain-mist': {
          '50': '#fafafa',
          '100': '#f4f4f5',
          '200': '#e5e5e6',
          '300': '#d5d6d7',
          '400': '#989a9e',
          '500': '#737578',
          '600': '#545659',
          '700': '#404245',
          '800': '#282829',
          '900': '#19191a',
          '950': '#090a0b',
        },
        brand: {
          primary: 'var(--brand-primary)',
          secondary: 'var(--brand-secondary)',
        },
        surface: {
          DEFAULT: 'var(--surface)',
          warm: 'var(--surface-warm)',
        },
        input: 'var(--input)',
        background: 'var(--background)',
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
        },
        border: 'var(--border)',
        accent: 'var(--accent)',
        danger: 'var(--danger)',
        success: 'var(--success)',
      },
      fontFamily: {
        sans: [
          'BnNumerals',
          'var(--font-hind-siliguri)',
          'var(--font-noto-sans-bengali)',
          'Hind Siliguri',
          'Noto Sans Bengali',
          'system-ui',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
