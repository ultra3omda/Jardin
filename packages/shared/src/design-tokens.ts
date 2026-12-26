/**
 * Klasso design system V8 « Liaison » — the one contract of colours and fonts.
 *
 * The site (`apps/web`) and the mobile app (`apps/mobile`, `@klasso/ui-mobile`) share ONE set of
 * values (ADR 0020, design-system/klasso/MASTER.md). Guard tests fail when either drifts:
 *   - web:    apps/web/lib/ui/__tests__/design-tokens.test.ts  (Vitest)
 *   - mobile: apps/mobile/lib/__tests__/design-tokens.test.ts  (Jest)
 *
 * A colour has one job: teal acts, six status meanings inform, coral decorates.
 * A school that chose its colour replaces the action colour only: ./tenant-brand.ts.
 *
 * This module is pure data (no deps). Metro reads it from source via the package
 * `exports["."].react-native` condition; web and api read it from `dist`.
 */

// ============================================================================
// Raw values
// ============================================================================

export const PALETTE = {
  paper: { 0: '#ffffff', 50: '#f8f6f1', 100: '#f1eee6', 200: '#e5e0d5', 300: '#d4cec0' },
  ink: {
    300: '#a9b3b7',
    400: '#7b878c',
    500: '#62717a',
    600: '#4a5a63',
    700: '#2f424a',
    900: '#14262e',
  },
  night: { 600: '#2a555f', 700: '#1c4049', 800: '#0f2a32', 900: '#0b2027' },
  teal: {
    50: '#eef7f6',
    100: '#e3f1f0',
    200: '#bfe0dd',
    500: '#12908f',
    600: '#0b7375',
    700: '#095f61',
    800: '#074b4d',
  },
  coral: {
    50: '#fdede6',
    100: '#fbd9cc',
    400: '#f58665',
    500: '#f2683f',
    600: '#d9532b',
    700: '#b8431d',
  },
  green: { 50: '#e4f3e9', 500: '#2e9e5b', 700: '#1b6b3f' },
  amber: { 50: '#fcefd2', 400: '#f0b341', 500: '#bd7a0c', 700: '#855200' },
  red: { 50: '#fce8e5', 500: '#d6453a', 700: '#b3261e' },
  blue: { 50: '#e4eef9', 500: '#3b82c4', 700: '#1f5c9e' },
  violet: { 50: '#ece9f8', 500: '#7c6bc9', 700: '#5a4aa3' },
  grey: { 50: '#ecefef', 500: '#7b878c', 700: '#4a5a63' },
} as const;

// ============================================================================
// What each colour is for
// ============================================================================

export const SEMANTIC_COLORS = {
  /** Page background, site and mobile. */
  surfacePage: PALETTE.paper[50],
  /** Cards, fields, sheets. */
  surfaceCard: PALETTE.paper[0],
  /** Table header, tab track, skeleton. */
  surfaceSunken: PALETTE.paper[100],
  /** Side menu of the site, dark blocks, toast. */
  surfaceNav: PALETTE.night[800],
  surfaceNavActive: PALETTE.night[700],
  /** Titles and text. */
  textDefault: PALETTE.ink[900],
  /** Hints, dates, captions. */
  textMuted: PALETTE.ink[600],
  textDisabled: PALETTE.ink[400],
  textOnNav: '#dce6e8',
  textOnNavMuted: '#9db1b6',
  textOnPrimary: PALETTE.paper[0],
  /** Outline of a card, separator. */
  borderHairline: PALETTE.paper[200],
  /** Outline of a field: 3:1 at least. */
  borderControl: PALETTE.ink[400],
  borderStrong: PALETTE.ink[600],
  /** Buttons, links, focus, the chosen item. The only colour a school replaces. */
  actionPrimary: PALETTE.teal[600],
  actionPrimaryHover: PALETTE.teal[700],
  actionPrimaryActive: PALETTE.teal[800],
  actionPrimarySoft: PALETTE.teal[100],
  /** Logo and pictures. Never a link, a button or a state. */
  brandSpark: PALETTE.coral[500],
  brandSparkSoft: PALETTE.coral[50],
  brandSparkText: PALETTE.coral[700],
} as const;

export const STATUS_ROLES = ['positive', 'caution', 'negative', 'info', 'rest', 'neutral'] as const;

/** The six meanings a status can have. A colour never comes without a shape and a word. */
export type StatusRole = (typeof STATUS_ROLES)[number];

export interface StatusColors {
  /** Text and icon. */
  fg: string;
  /** Background of a chip or of a notice. */
  bg: string;
  /** Dot, bar, gauge: looked at, not read. */
  dot: string;
  /** Filled background, rare. */
  solid: string;
  /** Text on `solid`. */
  onSolid: string;
}

export const STATUS_COLORS: Record<StatusRole, StatusColors> = {
  positive: {
    fg: PALETTE.green[700],
    bg: PALETTE.green[50],
    dot: PALETTE.green[500],
    solid: PALETTE.green[700],
    onSolid: PALETTE.paper[0],
  },
  caution: {
    fg: PALETTE.amber[700],
    bg: PALETTE.amber[50],
    dot: PALETTE.amber[500],
    solid: PALETTE.amber[400],
    onSolid: PALETTE.ink[900],
  },
  negative: {
    fg: PALETTE.red[700],
    bg: PALETTE.red[50],
    dot: PALETTE.red[500],
    solid: PALETTE.red[700],
    onSolid: PALETTE.paper[0],
  },
  info: {
    fg: PALETTE.blue[700],
    bg: PALETTE.blue[50],
    dot: PALETTE.blue[500],
    solid: PALETTE.blue[700],
    onSolid: PALETTE.paper[0],
  },
  rest: {
    fg: PALETTE.violet[700],
    bg: PALETTE.violet[50],
    dot: PALETTE.violet[500],
    solid: PALETTE.violet[700],
    onSolid: PALETTE.paper[0],
  },
  neutral: {
    fg: PALETTE.grey[700],
    bg: PALETTE.grey[50],
    dot: PALETTE.grey[500],
    solid: PALETTE.grey[700],
    onSolid: PALETTE.paper[0],
  },
};

/**
 * Eight pale tints for what is a category and not a status: the subjects of a timetable, the
 * kinds of activity. They tell things apart and mean nothing; each carries a dark text of its hue.
 */
export const CATEGORY_TINTS = [
  { bg: '#e3f1f0', edge: '#bfe0dd', ink: '#074b4d' },
  { bg: '#e4eef9', edge: '#bfd6ed', ink: '#1a4d85' },
  { bg: '#ece9f8', edge: '#d3cdee', ink: '#4c3e89' },
  { bg: '#fbe9ef', edge: '#f3c9d6', ink: '#8a2c4d' },
  { bg: '#fcefd2', edge: '#eed5a6', ink: '#704500' },
  { bg: '#e4f3e9', edge: '#bce0ca', ink: '#175a35' },
  { bg: '#fdede6', edge: '#fbd9cc', ink: '#8f3516' },
  { bg: '#ecefef', edge: '#d4dadb', ink: '#2f424a' },
] as const;

// ============================================================================
// The names of V7, kept as aliases until the last wave of the redesign
// ============================================================================

/**
 * What the names of V7 « Médina » paint now. A screen that is not converted yet takes the new
 * paper, ink and action colour through them; a converted screen uses the names above.
 * `ambre` was the coral of the buttons: it is the teal of the action, since coral no longer acts.
 */
export const V7_ALIASES = {
  navy: {
    50: PALETTE.paper[100],
    300: PALETTE.paper[300],
    400: '#b9c7cb',
    500: SEMANTIC_COLORS.textOnNavMuted,
    600: PALETTE.ink[500],
    700: PALETTE.ink[600],
    800: PALETTE.night[700],
    900: PALETTE.night[800],
  },
  ink: {
    300: PALETTE.ink[300],
    500: PALETTE.ink[600],
    700: PALETTE.ink[700],
    900: PALETTE.ink[900],
  },
  status: {
    success500: PALETTE.green[500],
    success100: PALETTE.green[50],
    info500: PALETTE.blue[700],
    info100: PALETTE.blue[50],
    danger500: PALETTE.red[500],
  },
  surface: PALETTE.paper[0],
  paper50: PALETTE.paper[50],
  paper100: PALETTE.paper[100],
  line: PALETTE.paper[200],
  ambre: {
    50: PALETTE.teal[50],
    100: PALETTE.teal[100],
    200: PALETTE.teal[200],
    300: '#8cc7c3',
    400: PALETTE.teal[500],
    500: PALETTE.teal[600],
    600: PALETTE.teal[700],
    700: PALETTE.teal[800],
    900: PALETTE.night[800],
    action: PALETTE.teal[600],
  },
  /** Mobile only: the bright teal that stood next to the coral. */
  teal: {
    50: PALETTE.teal[50],
    100: PALETTE.teal[200],
    500: PALETTE.teal[500],
    600: PALETTE.teal[600],
    700: PALETTE.teal[700],
  },
  /** Mobile only: gold is now « to watch ». */
  gold: {
    50: PALETTE.amber[50],
    100: '#f8dfa6',
    500: PALETTE.amber[400],
    600: PALETTE.amber[500],
    700: PALETTE.amber[700],
  },
  /** Mobile only: grape is now « rest ». */
  grape: {
    50: PALETTE.violet[50],
    100: '#d5cff0',
    500: PALETTE.violet[500],
    600: '#6b5ab6',
    700: PALETTE.violet[700],
  },
} as const;

// ============================================================================
// Brand typography — canonical family names (loading is per-platform)
// ============================================================================

/**
 * Canonical font family names. Web loads them via next/font CSS variables;
 * mobile embeds the .ttf faces via expo-font in apps/mobile/app/_layout.tsx
 * (e.g. "Fraunces-SemiBold"). The CANONICAL family is what both must agree on.
 * Fraunces writes the title of a page and nothing else.
 */
export const BRAND_FONTS = {
  /** Page title. */
  display: 'Fraunces',
  /** Everything else, with tabular figures. */
  body: 'Public Sans',
  /** Page title — Arabic (RTL). */
  displayArabic: 'Markazi Text',
  /** Body copy — Arabic (RTL). */
  bodyArabic: 'IBM Plex Sans Arabic',
  /** Monospace (code, references). */
  mono: 'JetBrains Mono',
} as const;

// ============================================================================
// Scales
// ============================================================================

/** Both platforms use a 4px spacing grid. */
export const SPACING_BASE_PX = 4;

/** The radius says what the object is. */
export const RADIUS_PX = { mark: 6, control: 10, container: 14, floating: 20, pill: 999 } as const;

/** Smallest height of what a finger presses. */
export const TOUCH_TARGET_PX = { web: 44, mobile: 48 } as const;

/** Nothing moves by itself; a way out is shorter than a way in. */
export const MOTION_MS = { press: 120, reveal: 180, surface: 240, leave: 120 } as const;

export type Palette = typeof PALETTE;
export type SemanticColors = typeof SEMANTIC_COLORS;
export type V7Aliases = typeof V7_ALIASES;
export type BrandFonts = typeof BRAND_FONTS;
