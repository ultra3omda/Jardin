/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
    '../../packages/ui-mobile/src/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // V1.6 brand colors (runtime tenant CSS vars) — preserved
        brand: {
          primary: 'rgb(var(--brand-primary) / <alpha-value>)',
          secondary: 'rgb(var(--brand-secondary) / <alpha-value>)',
        },
        // The tokens of @klasso/ui-mobile, checked by lib/__tests__/design-tokens.test.ts.
        navy: {
          500: '#9db1b6',
          600: '#62717a',
          700: '#4a5a63',
          800: '#1c4049',
          900: '#0f2a32',
        },
        ambre: {
          50: '#eef7f6',
          100: '#e3f1f0',
          500: '#0b7375',
          600: '#095f61',
          700: '#074b4d',
        },
        paper: {
          50: '#f8f6f1',
          100: '#f1eee6',
        },
        surface: '#ffffff',
        ink: {
          300: '#a9b3b7',
          500: '#4a5a63',
          700: '#2f424a',
          900: '#14262e',
        },
      },
    },
  },
  plugins: [],
};
