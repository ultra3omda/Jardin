import type { Config } from 'tailwindcss';

import { CATEGORY_COLOURS, PALETTE_ALIASES } from './lib/ui/palette-aliases';

/** `bg-olive`, `bg-olive/15`: a colour whose variable holds the three numbers of `oklch()`. */
const oklchVar = (name: string) => `oklch(var(--${name}) / <alpha-value>)`;

/**
 * `bg-navy-900`, `bg-navy-900/60`: a colour whose variable holds a hex value. Tailwind cannot
 * make such a value translucent and drops the class without a word, so it is mixed here.
 */
function hexVar(name: string): string {
  const color = ({ opacityValue }: { opacityValue?: string }) => {
    const opacity = Number(opacityValue);
    if (Number.isNaN(opacity)) return `var(--${name})`;
    return `color-mix(in srgb, var(--${name}) ${Math.round(opacity * 100)}%, transparent)`;
  };
  // Tailwind accepts functions here; only its type definitions do not know it.
  return color as unknown as string;
}

/** `text-positive`, `bg-positive-soft`, `bg-positive-dot`, `bg-positive-solid text-positive-on-solid`. */
function statusVars(role: string) {
  return {
    DEFAULT: hexVar(`status-${role}-fg`),
    soft: hexVar(`status-${role}-bg`),
    dot: hexVar(`status-${role}-dot`),
    solid: hexVar(`status-${role}-solid`),
    'on-solid': hexVar(`status-${role}-on-solid`),
  };
}

/**
 * How much of a colour is left under the pointer and under the finger. On the teal of Klasso they
 * give `--action-primary-hover` and `--action-primary-active`; on the colour of a school, the same
 * step darker, which no fixed value could follow.
 */
const HOVER = 83;
const ACTIVE = 65;
const darker = (color: string, percent: number) =>
  `color-mix(in srgb, ${color} ${percent}%, black)`;

const config: Config = {
  darkMode: ['class'],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: { '2xl': '1400px' },
    },
    extend: {
      colors: {
        // Families that pages chose by hand, repainted as the six status meanings (ADR 0020).
        ...PALETTE_ALIASES,
        // ── Design system V8 « Liaison »: the names a converted screen uses ──────────────
        page: hexVar('surface-page'),
        sunken: hexVar('surface-sunken'),
        night: { DEFAULT: hexVar('surface-nav'), active: hexVar('surface-nav-active') },
        'on-night': { DEFAULT: hexVar('text-on-nav'), muted: hexVar('text-on-nav-muted') },
        hairline: hexVar('border-hairline'),
        control: { DEFAULT: hexVar('border-control'), strong: hexVar('border-strong') },
        // What is switched off says so by its colour, never by an opacity.
        disabled: hexVar('text-disabled'),
        // The veil behind a dialog.
        scrim: 'var(--surface-scrim)',
        spark: {
          DEFAULT: hexVar('brand-spark'),
          soft: hexVar('brand-spark-soft'),
          text: hexVar('brand-spark-text'),
        },
        positive: statusVars('positive'),
        caution: statusVars('caution'),
        negative: {
          ...statusVars('negative'),
          'solid-hover': darker('var(--status-negative-solid)', HOVER),
        },
        info: statusVars('info'),
        rest: statusVars('rest'),
        neutral: { ...PALETTE_ALIASES.neutral, ...statusVars('neutral') },
        // What is a category and not a status: `bg-category-3 text-category-3-ink border-category-3-edge`.
        category: CATEGORY_COLOURS,
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          hover: darker('hsl(var(--primary))', HOVER),
          active: darker('hsl(var(--primary))', ACTIVE),
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // Tunisian Editorial palette (V0.5) — references CSS vars set in globals.css
        paper: {
          DEFAULT: oklchVar('paper'),
          alt: oklchVar('paper-2'),
          edge: oklchVar('paper-edge'),
          50: hexVar('paper-50'),
          100: hexVar('paper-100'),
        },
        ink: {
          DEFAULT: oklchVar('ink'),
          muted: oklchVar('ink-2'),
          faded: oklchVar('ink-mute'),
          // Hints and dates: `--ink-300` itself is too pale to be read (2.6:1).
          300: 'hsl(var(--muted-foreground))',
          400: 'hsl(var(--muted-foreground))',
          500: hexVar('ink-500'),
          700: hexVar('ink-700'),
          900: hexVar('ink-900'),
        },
        terracotta: {
          DEFAULT: oklchVar('terracotta'),
          dark: oklchVar('terracotta-2'),
        },
        ochre: oklchVar('ochre'),
        'teal-deep': oklchVar('teal-deep'),
        olive: oklchVar('olive'),
        'rose-dust': oklchVar('rose-dust'),
        // V7 design tokens (Klasio-inspired) — references CSS vars set in globals.css
        navy: {
          50: hexVar('navy-50'),
          300: hexVar('navy-300'),
          400: hexVar('navy-400'),
          500: hexVar('navy-500'),
          600: hexVar('navy-600'),
          700: hexVar('navy-700'),
          800: hexVar('navy-800'),
          900: hexVar('navy-900'),
        },
        ambre: {
          50: hexVar('ambre-50'),
          100: hexVar('ambre-100'),
          200: hexVar('ambre-200'),
          300: hexVar('ambre-300'),
          400: hexVar('ambre-400'),
          500: hexVar('ambre-500'),
          600: hexVar('ambre-600'),
          700: hexVar('ambre-700'),
          action: hexVar('ambre-action'),
        },
        surface: hexVar('surface'),
      },
      // The bright coral is for decoration (icons, gradients, borders). Behind white text, as a
      // link or as a focus ring, the same class names give the darker shades that can be read.
      backgroundColor: {
        ambre: { 500: hexVar('ambre-action'), 600: hexVar('ambre-700') },
      },
      textColor: {
        primary: { DEFAULT: 'hsl(var(--primary-text))' },
        ambre: { 600: hexVar('ambre-action') },
      },
      ringColor: {
        ambre: { 400: hexVar('ambre-action') },
        navy: { 500: 'hsl(var(--ring))' },
      },
      // The radius says what the object is: a mark, a control, a container, what floats.
      borderRadius: {
        sm: 'var(--radius-mark)',
        md: 'var(--radius-control)',
        lg: 'var(--radius-container)',
        xl: 'var(--radius-container)',
        '2xl': 'var(--radius-floating)',
        '3xl': 'var(--radius-floating)',
      },
      // What lies on the page has no shadow: a shadow says « I float ».
      boxShadow: {
        raised: 'var(--elevation-raised)',
        floating: 'var(--elevation-floating)',
        modal: 'var(--elevation-modal)',
      },
      transitionDuration: {
        press: '120ms',
        reveal: '180ms',
        surface: '240ms',
      },
      transitionTimingFunction: {
        standard: 'cubic-bezier(0.2, 0, 0, 1)',
        enter: 'cubic-bezier(0, 0, 0, 1)',
        exit: 'cubic-bezier(0.4, 0, 1, 1)',
      },
      fontFamily: {
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
        // Without this, `font-serif` is the serif of the visitor's computer.
        serif: ['var(--font-display)', 'Georgia', 'serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
        'sans-ar': ['var(--font-body-ar)', 'system-ui', 'sans-serif'],
        'display-ar': ['var(--font-display-ar)', 'Amiri', 'serif'],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0.4deg)' },
          '50%': { transform: 'translateY(-12px) rotate(-0.4deg)' },
        },
        'pulse-dot': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.35', transform: 'scale(0.75)' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'glow-pulse': {
          '0%, 100%': { opacity: '0.2' },
          '50%': { opacity: '0.35' },
        },
        // The one orchestrated entrance of the app: a line of « à traiter » on the first screen.
        'line-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        float: 'float 7s ease-in-out infinite',
        'pulse-dot': 'pulse-dot 2s ease-in-out infinite',
        'fade-up': 'fade-up 0.5s ease-out both',
        'glow-pulse': 'glow-pulse 4s ease-in-out infinite',
        'line-in': 'line-in 180ms cubic-bezier(0, 0, 0, 1) both',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
