/**
 * The faces of the app. Fraunces (serif) for display/headings, Public Sans
 * (sans) for body — mirrors the web charter.
 *
 * The family names MUST match the keys registered via expo-font's `useFonts`
 * in apps/mobile/app/_layout.tsx. When a `fontFamily` is set, the embedded
 * weight wins, so pick the matching face rather than relying on `fontWeight`.
 */
export const fonts = {
  /** Fraunces SemiBold — section titles, screen headers. */
  display: 'Fraunces-SemiBold',
  /** Fraunces Bold — hero titles. */
  displayBold: 'Fraunces-Bold',
  /** Public Sans Regular — body copy. */
  body: 'PublicSans-Regular',
  /** Public Sans Medium — emphasised body. */
  bodyMedium: 'PublicSans-Medium',
  /** Public Sans SemiBold — buttons, labels. */
  bodySemibold: 'PublicSans-SemiBold',
  /** Public Sans Bold — strong emphasis. */
  bodyBold: 'PublicSans-Bold',
} as const;

export type FontTokens = typeof fonts;

/**
 * The faces of Arabic letters (MASTER.md § 5), as on the website: Markazi Text for the title of
 * the page, IBM Plex Sans Arabic for the rest. Both draw Latin letters and Western figures too.
 *
 * Their files are only fetched when the app is in Arabic (apps/mobile/lib/arabic-fonts.ts), under
 * these names: one weight is one file, so there is none here that no role writes with.
 */
export const arabicFonts = {
  /** Markazi Text SemiBold — the title of the page. */
  display: 'MarkaziText-SemiBold',
  /** IBM Plex Sans Arabic Regular — body copy. */
  body: 'IBMPlexSansArabic-Regular',
  /** IBM Plex Sans Arabic Medium — the label of a field. */
  bodyMedium: 'IBMPlexSansArabic-Medium',
  /** IBM Plex Sans Arabic SemiBold — section and card titles, buttons, chips. */
  bodySemibold: 'IBMPlexSansArabic-SemiBold',
} as const;

export type ArabicFontTokens = typeof arabicFonts;
