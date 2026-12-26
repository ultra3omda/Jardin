/**
 * The colours of the mobile app — design system V8 « Liaison » (ADR 0020).
 *
 * The same values as the site, shade for shade: both are checked against the one contract of
 * @ecole-saas/shared (design-tokens.ts) by apps/mobile/lib/__tests__/design-tokens.test.ts.
 *
 * A colour has one job. Teal acts and is the only colour a school replaces: read it from
 * `useTheme()`, never from here. Six status meanings inform (`statusColors`). Coral decorates.
 */

/** What a converted screen writes with. */
export const semantic = {
  /** Page background. */
  page: '#f8f6f1',
  /** Cards, fields, sheets. */
  card: '#ffffff',
  /** Table header, tab track, skeleton. */
  sunken: '#f1eee6',
  /** Dark blocks, toast. */
  night: '#0f2a32',
  /** Titles and text. */
  text: '#14262e',
  /** Hints, dates, captions. */
  textMuted: '#4a5a63',
  textDisabled: '#7b878c',
  /** Outline of a card, separator. */
  hairline: '#e5e0d5',
  /** Outline of a field. */
  control: '#7b878c',
  /** The teal of Klasso. A school replaces it: screens read `useTheme().primary`. */
  action: '#0b7375',
  actionPressed: '#074b4d',
  actionSoft: '#e3f1f0',
  /** Logo and pictures. Never a link, a button or a state. */
  spark: '#f2683f',
  sparkSoft: '#fdede6',
} as const;

/** The six meanings of a status: text and icon, chip, dot or gauge, filled chip and its text. */
export const statusColors = {
  positive: { fg: '#1b6b3f', bg: '#e4f3e9', dot: '#2e9e5b', solid: '#1b6b3f', onSolid: '#ffffff' },
  caution: { fg: '#855200', bg: '#fcefd2', dot: '#bd7a0c', solid: '#f0b341', onSolid: '#14262e' },
  negative: { fg: '#b3261e', bg: '#fce8e5', dot: '#d6453a', solid: '#b3261e', onSolid: '#ffffff' },
  info: { fg: '#1f5c9e', bg: '#e4eef9', dot: '#3b82c4', solid: '#1f5c9e', onSolid: '#ffffff' },
  rest: { fg: '#5a4aa3', bg: '#ece9f8', dot: '#7c6bc9', solid: '#5a4aa3', onSolid: '#ffffff' },
  neutral: { fg: '#4a5a63', bg: '#ecefef', dot: '#7b878c', solid: '#4a5a63', onSolid: '#ffffff' },
} as const;

/**
 * The names of V7 « Médina », kept as aliases until the money screens are converted
 * (`V7_ALIASES` of @ecole-saas/shared). `ambre` was the coral of the buttons: coral no longer
 * acts, so it is the teal of the action. `gold` is « to watch », `grape` is « rest ».
 * A converted screen uses `semantic`, `statusColors` and `useTheme()`.
 */
export const colors = {
  navy: {
    50: '#f1eee6',
    300: '#d4cec0',
    400: '#b9c7cb',
    500: '#9db1b6',
    600: '#62717a',
    700: '#4a5a63',
    800: '#1c4049',
    900: '#0f2a32',
  },
  ambre: {
    50: '#eef7f6',
    100: '#e3f1f0',
    200: '#bfe0dd',
    300: '#8cc7c3',
    400: '#12908f',
    500: '#0b7375',
    600: '#095f61',
    700: '#074b4d',
    900: '#0f2a32',
    action: '#0b7375',
  },
  teal: {
    50: '#eef7f6',
    100: '#bfe0dd',
    500: '#12908f',
    600: '#0b7375',
    700: '#095f61',
  },
  gold: {
    50: '#fcefd2',
    100: '#f8dfa6',
    500: '#f0b341',
    600: '#bd7a0c',
    700: '#855200',
  },
  grape: {
    50: '#ece9f8',
    100: '#d5cff0',
    500: '#7c6bc9',
    600: '#6b5ab6',
    700: '#5a4aa3',
  },
  /** For a screen that is not converted yet and has to say « needs an action ». */
  red: {
    50: '#fce8e5',
    100: '#f4c4bf',
    500: '#d6453a',
    600: '#b3261e',
    700: '#b3261e',
  },
  paper: {
    50: '#f8f6f1',
    100: '#f1eee6',
  },
  surface: '#ffffff',
  // Hairline border — visible on both white surfaces and the page. Use for card / button outlines.
  line: '#e5e0d5',
  ink: {
    300: '#a9b3b7',
    500: '#4a5a63',
    700: '#2f424a',
    900: '#14262e',
  },
  status: {
    success500: '#2e9e5b',
    success100: '#e4f3e9',
    info500: '#1f5c9e',
    info100: '#e4eef9',
    danger500: '#d6453a',
  },
  // The shades to write with, and to put behind a white text. Each of these is measured on the
  // surfaces of the app by apps/mobile/lib/__tests__/contrast.test.ts.
  /** The colour of Klasso where it carries text: buttons, links. */
  action: semantic.action,
  /** Hints, dates, placeholders. */
  muted: semantic.textMuted,
  /** Errors, and what deletes. */
  danger: statusColors.negative.fg,
  success: statusColors.positive.fg,
  warning: statusColors.caution.fg,
  /** The border of a field, which shows where to type. */
  outline: semantic.control,
  white: '#ffffff',
  black: '#000000',
} as const;

export type ColorTokens = typeof colors;
export type StatusRole = keyof typeof statusColors;
