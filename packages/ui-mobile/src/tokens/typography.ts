/**
 * The scale of the texts — design system V8 « Liaison » (MASTER.md § 5).
 *
 * `textVariants` is what the `Text` component writes with: these sizes and no other. The font
 * FAMILIES live in ./fonts (the names registered via expo-font in apps/mobile/app/_layout.tsx).
 * `typography` keeps the sizes of V7 for the screens that are not converted yet.
 */
import { arabicFonts, fonts } from './fonts';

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

/** What `faceOf` gives a text: an embedded face, or a weight for the font of the phone. */
export interface TextVariantFace {
  fontFamily?: string;
  fontWeight?: Weight;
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

interface ArabicVariantStyle {
  /** The embedded Arabic face that has the weight of the Latin one. */
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
}

/**
 * The same roles in Arabic letters, once their faces are there (MASTER.md § 5).
 *
 * The title is in Markazi Text, whose letters are small for their size: the website writes it one
 * step up with lines of 1.43 (apps/web/components/ui/page-header.tsx, 24 / 32 becomes 28 / 40), so
 * 28 / 34 becomes 32 / 46 here. The rest is in IBM Plex Sans Arabic at the size of the Latin text,
 * as on the website, with the lines a quarter taller that Arabic already has in the app: a phone
 * cuts what goes over a line, which a browser does not.
 */
export const arabicTextVariants = {
  title: { fontFamily: arabicFonts.display, fontSize: 32, lineHeight: 46 },
  section: { fontFamily: arabicFonts.bodySemibold, fontSize: 18, lineHeight: 33 },
  cardTitle: { fontFamily: arabicFonts.bodySemibold, fontSize: 16, lineHeight: 30 },
  body: { fontFamily: arabicFonts.body, fontSize: 16, lineHeight: 30 },
  label: { fontFamily: arabicFonts.bodyMedium, fontSize: 16, lineHeight: 30 },
  button: { fontFamily: arabicFonts.bodySemibold, fontSize: 16, lineHeight: 30 },
  hint: { fontFamily: arabicFonts.body, fontSize: 14, lineHeight: 25 },
  hintStrong: { fontFamily: arabicFonts.bodySemibold, fontSize: 14, lineHeight: 25 },
  chip: { fontFamily: arabicFonts.bodySemibold, fontSize: 12, lineHeight: 20 },
} as const satisfies Record<TextVariant, ArabicVariantStyle>;

const ARABIC = /[\u0600-\u06ff]/;

/** Whether a text has Arabic letters in it, even among Latin ones. */
export function hasArabic(text: string): boolean {
  return ARABIC.test(text);
}

/** Space between letters, for Latin ones only: Arabic letters are joined, any space breaks the word. */
export function spacingFor(text: string, spacing: number): number {
  return hasArabic(text) ? 0 : spacing;
}

/**
 * What writes a text: the Latin faces, the Arabic ones, or the font of the phone for Arabic
 * letters whose faces are not there (another language, files still on their way or lost).
 */
export type Writing = 'latin' | 'arabic' | 'phone';

/** A text without an Arabic letter keeps the Latin faces in an Arabic page: a name, an amount. */
export function writingOf(text: string, hasArabicFaces: boolean): Writing {
  if (!hasArabic(text)) return 'latin';
  return hasArabicFaces ? 'arabic' : 'phone';
}

/** The style of a role. With an embedded face there is no weight: a second one would thicken it. */
export function faceOf(variant: TextVariant, writing: Writing): TextVariantFace {
  const { fontFamily, fontWeight, fontSize, lineHeight, ...rest } = textVariants[variant];
  if (writing === 'latin') return { fontFamily, fontSize, lineHeight, ...rest };
  if (writing === 'arabic') return { ...arabicTextVariants[variant], letterSpacing: 0 };
  return {
    fontWeight,
    fontSize,
    lineHeight: Math.round(lineHeight * ARABIC_LINE_HEIGHT),
    letterSpacing: 0,
  };
}
