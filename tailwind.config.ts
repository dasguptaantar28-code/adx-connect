import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#0B7A3B',
          blue: '#087EA4',
          cyan: '#00C9D8',
          black: '#050807',
          bg: '#0B1110',
          surface: '#111A18',
          card: '#141F1D',
          border: '#1E2E2B',
          secondary: '#A7B5B0',
        },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      backgroundImage: {
        'adx-gradient': 'linear-gradient(135deg, #0B7A3B 0%, #087EA4 55%, #00C9D8 100%)',
        'adx-glow': 'radial-gradient(circle at top, rgba(0, 201, 216, 0.16), rgba(11, 122, 59, 0.08) 45%, transparent 75%)',
      },
      boxShadow: {
        'adx-glow': '0 0 30px -5px rgba(0, 201, 216, 0.25)',
        'adx-card': '0 8px 32px rgba(0, 0, 0, 0.45)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
