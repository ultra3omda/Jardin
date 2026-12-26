/**
 * The scale of the texts — design system V8 « Liaison » (MASTER.md § 5).
 *
 * `textVariants` is what the `Text` component writes with: these sizes and no other. The font
 * FAMILIES live in ./fonts (the names registered via expo-font in apps/mobile/app/_layout.tsx).
 * `typography` keeps the sizes of V7 for the screens that are not converted yet.
 */
import { fonts } from './fonts';

export const typography = {
  /** Brand / heading font (Fraunces SemiBold). Mirrors fonts.display. */
  fontFamilyBrand: fonts.display,
  /** Body font (Public Sans Regular). Mirrors fonts.body. */
  fontFamilyBody: fonts.body,
  sizes: {
    h1: 28,
    h2: 22,
    h3: 18,
    body: 14,
    small: 12,
    label: 11,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extra: '800' as const,
  },
  letterSpacing: {
    label: 1.1,
  },
} as const;

export type TypographyTokens = typeof typography;

type Weight = '400' | '500' | '600';

interface TextVariantStyle {
  /** The embedded face: with a `fontFamily`, its weight wins over `fontWeight`. */
  fontFamily: string;
  /** The same weight for a text the phone writes with a font of its own (Arabic). */
  fontWeight: Weight;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
}

/** A hundredth of the size, taken off between the letters of a page title. */
const TITLE_TRACKING = -0.28;

/** Size / line height of each role. 12 is the floor, kept for chips and tabs. */
export const textVariants = {
  /** The title of the page, and nothing else: Fraunces never writes a figure or a card. */
  title: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: TITLE_TRACKING,
  },
  section: { fontFamily: fonts.bodySemibold, fontWeight: '600', fontSize: 18, lineHeight: 26 },
  cardTitle: { fontFamily: fonts.bodySemibold, fontWeight: '600', fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontWeight: '400', fontSize: 16, lineHeight: 24 },
  /** The label of a field. */
  label: { fontFamily: fonts.bodyMedium, fontWeight: '500', fontSize: 16, lineHeight: 24 },
  /** What a button says. */
  button: { fontFamily: fonts.bodySemibold, fontWeight: '600', fontSize: 16, lineHeight: 24 },
  hint: { fontFamily: fonts.body, fontWeight: '400', fontSize: 14, lineHeight: 20 },
  /** A few words that count in a hint: the title of a notice, what a toast offers. */
  hintStrong: { fontFamily: fonts.bodySemibold, fontWeight: '600', fontSize: 14, lineHeight: 20 },
  chip: { fontFamily: fonts.bodySemibold, fontWeight: '600', fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TextVariantStyle>;

export type TextVariant = keyof typeof textVariants;

/** Arabic lines are taller: their letters go further above and below the line. */
export const ARABIC_LINE_HEIGHT = 1.25;

const ARABIC = /[\u0600-\u06ff]/;

/** Whether a text has Arabic letters in it, even among Latin ones. */
export function hasArabic(text: string): boolean {
  return ARABIC.test(text);
}

/** Space between letters, for Latin ones only: Arabic letters are joined, any space breaks the word. */
export function spacingFor(text: string, spacing: number): number {
  return hasArabic(text) ? 0 : spacing;
}
