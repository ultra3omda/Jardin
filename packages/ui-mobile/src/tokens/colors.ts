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
  /** The veil behind a dialog or a sheet, as on the site. */
  scrim: 'rgba(11,32,39,0.48)',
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

export type StatusRole = keyof typeof statusColors;
