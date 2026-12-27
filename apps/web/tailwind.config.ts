import type { Config } from 'tailwindcss';

import { CATEGORY_COLOURS } from './lib/ui/category-colours';

/**
 * `bg-night`, `bg-night/60`: a colour whose variable holds a hex value. Tailwind cannot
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

const PICTO_COLOURS = ['ink', 'teal', 'mint', 'coral', 'peach', 'sun', 'amber', 'cream', 'sky'];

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
        // The names of the design system V8 « Liaison » (ADR 0020). No page chooses a shade of a
        // Tailwind family by hand: a test refuses it (components/ui/__tests__/v8-names-only.test.ts).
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
        neutral: statusVars('neutral'),
        // The signs drawn for Klasso: `fill-picto-coral`.
        picto: Object.fromEntries(PICTO_COLOURS.map((name) => [name, hexVar(`picto-${name}`)])),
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
      },
      // As a text, the colour of a school is darkened until it can be read.
      textColor: {
        primary: { DEFAULT: 'hsl(var(--primary-text))' },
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
        // The one orchestrated entrance of the app: a line of « à traiter » on the first screen.
        'line-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'line-in': 'line-in 180ms cubic-bezier(0, 0, 0, 1) both',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
