/**
 * What the colour families of Tailwind paint in Klasso (ADR 0020).
 *
 * Pages written before the design system V8 chose their colours by hand: `bg-green-100` here,
 * `bg-emerald-100` there for the same state. Until each of them is converted to `StatusChip` and
 * to the named colours, every family is redefined as the ramp of the meaning it stood for, so the
 * whole site already speaks with six status colours and warm greys.
 *
 * In each ramp, 100 is the background of a chip, 500 its dot, 700 its text
 * (`STATUS_COLORS` of @ecole-saas/shared; a guard test compares them).
 * New code never uses these families: the last wave of the redesign removes this file.
 */
type Ramp = Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950, string>;

const RAMPS = {
  positive: {
    50: '#f2f9f4',
    100: '#e4f3e9',
    200: '#bce0ca',
    300: '#89c8a2',
    400: '#52af77',
    500: '#2e9e5b',
    600: '#1b6b3f',
    700: '#1b6b3f',
    800: '#175a35',
    900: '#12472a',
    950: '#0d331e',
  },
  caution: {
    50: '#fef7e8',
    100: '#fcefd2',
    200: '#eed5a6',
    300: '#dcb46f',
    400: '#ca9134',
    500: '#bd7a0c',
    600: '#855200',
    700: '#855200',
    800: '#704500',
    900: '#583600',
    950: '#402700',
  },
  negative: {
    50: '#fef4f2',
    100: '#fce8e5',
    200: '#f4c4bf',
    300: '#e99690',
    400: '#de665c',
    500: '#d6453a',
    600: '#b3261e',
    700: '#b3261e',
    800: '#962019',
    900: '#761914',
    950: '#56120e',
  },
  info: {
    50: '#f2f6fc',
    100: '#e4eef9',
    200: '#bfd6ed',
    300: '#90b8de',
    400: '#5d98cf',
    500: '#3b82c4',
    600: '#1f5c9e',
    700: '#1f5c9e',
    800: '#1a4d85',
    900: '#143d68',
    950: '#0f2c4c',
  },
  rest: {
    50: '#f6f4fc',
    100: '#ece9f8',
    200: '#d3cdee',
    300: '#b4aae0',
    400: '#9284d2',
    500: '#7c6bc9',
    600: '#5a4aa3',
    700: '#5a4aa3',
    800: '#4c3e89',
    900: '#3b316c',
    950: '#2b244e',
  },
  action: {
    50: '#eef7f6',
    100: '#e3f1f0',
    200: '#bfe0dd',
    300: '#7ac0c0',
    400: '#3ca3a2',
    500: '#12908f',
    600: '#0b7375',
    700: '#095f61',
    800: '#074b4d',
    900: '#0f2a32',
    950: '#0b2027',
  },
  neutral: {
    50: '#f5f2ea',
    100: '#f1eee6',
    200: '#e5e0d5',
    300: '#d4cec0',
    400: '#7b878c',
    500: '#62717a',
    600: '#4a5a63',
    700: '#2f424a',
    800: '#1e333b',
    900: '#14262e',
    950: '#0b2027',
  },
} satisfies Record<string, Ramp>;

/** Family of Tailwind → the ramp that paints it. */
const MEANING_OF_FAMILY = {
  slate: 'neutral',
  gray: 'neutral',
  zinc: 'neutral',
  neutral: 'neutral',
  stone: 'neutral',
  green: 'positive',
  emerald: 'positive',
  lime: 'positive',
  amber: 'caution',
  yellow: 'caution',
  orange: 'caution',
  red: 'negative',
  rose: 'negative',
  blue: 'info',
  sky: 'info',
  indigo: 'info',
  cyan: 'info',
  violet: 'rest',
  purple: 'rest',
  fuchsia: 'rest',
  pink: 'rest',
  teal: 'action',
} as const satisfies Record<string, keyof typeof RAMPS>;

export const STATUS_RAMPS = RAMPS;

/**
 * The eight pale tints of what is a category and not a status (`CATEGORY_TINTS` of
 * @ecole-saas/shared, which a guard test compares). These stay after the aliases are gone.
 */
export const CATEGORY_COLOURS = {
  1: { DEFAULT: '#e3f1f0', edge: '#bfe0dd', ink: '#074b4d' },
  2: { DEFAULT: '#e4eef9', edge: '#bfd6ed', ink: '#1a4d85' },
  3: { DEFAULT: '#ece9f8', edge: '#d3cdee', ink: '#4c3e89' },
  4: { DEFAULT: '#fbe9ef', edge: '#f3c9d6', ink: '#8a2c4d' },
  5: { DEFAULT: '#fcefd2', edge: '#eed5a6', ink: '#704500' },
  6: { DEFAULT: '#e4f3e9', edge: '#bce0ca', ink: '#175a35' },
  7: { DEFAULT: '#fdede6', edge: '#fbd9cc', ink: '#8f3516' },
  8: { DEFAULT: '#ecefef', edge: '#d4dadb', ink: '#2f424a' },
} as const;

/** `theme.extend.colors` of Tailwind: each family it knows, repainted. */
export const PALETTE_ALIASES: Record<string, Ramp> = Object.fromEntries(
  Object.entries(MEANING_OF_FAMILY).map(([family, meaning]) => [family, RAMPS[meaning]]),
);
