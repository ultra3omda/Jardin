/**
 * How each role is written in Arabic letters (MASTER.md § 5): Markazi Text for the title of the
 * page, IBM Plex Sans Arabic for the rest, as on the website.
 */
import { arabicFonts, fonts } from '@klasso/ui-mobile/src/tokens/fonts';
import {
  arabicTextVariants,
  faceOf,
  textVariants,
  writingOf,
  type TextVariant,
} from '@klasso/ui-mobile/src/tokens/typography';

const VARIANTS = Object.keys(textVariants) as TextVariant[];
const REST = VARIANTS.filter((variant) => variant !== 'title');

/** The name of a weight at the end of the name of a face. */
const WEIGHT_NAMES = { '400': 'Regular', '500': 'Medium', '600': 'SemiBold' } as const;

describe('the Arabic face of a role', () => {
  it('exists for every role a text can have', () => {
    expect(Object.keys(arabicTextVariants).sort()).toEqual([...VARIANTS].sort());
  });

  it('is Markazi Text for the title, one size up, with the lines the website gives it', () => {
    // apps/web/components/ui/page-header.tsx: 24 / 32 becomes 28 / 40, and 30 / 38 becomes 34 / 48.
    expect(arabicTextVariants.title).toEqual({
      fontFamily: 'MarkaziText-SemiBold',
      fontSize: textVariants.title.fontSize + 4,
      lineHeight: 46,
    });
    expect(arabicTextVariants.title.lineHeight / arabicTextVariants.title.fontSize).toBeCloseTo(
      40 / 28,
      1,
    );
  });

  it.each(REST)(
    'is IBM Plex Sans Arabic for a %s, at the weight and the size of the Latin one',
    (variant) => {
      const latin = textVariants[variant];
      const arabic = arabicTextVariants[variant];

      expect(arabic.fontFamily).toBe(`IBMPlexSansArabic-${WEIGHT_NAMES[latin.fontWeight]}`);
      expect(arabic.fontSize).toBe(latin.fontSize);
    },
  );

  it.each(REST)('gives a %s the taller lines Arabic already has in the app', (variant) => {
    expect(arabicTextVariants[variant].lineHeight).toBe(
      Math.round(textVariants[variant].lineHeight * 1.25),
    );
  });

  it.each(REST)('leaves a %s the room its tallest and lowest letters take', (variant) => {
    // IBM Plex Sans Arabic draws from 1.075 em above the line to 0.568 em under it.
    const { fontSize, lineHeight } = arabicTextVariants[variant];

    expect(lineHeight).toBeGreaterThanOrEqual(Math.ceil(fontSize * (1.075 + 0.568)));
  });

  it('leaves the title the room of Markazi Text, which draws from 0.823 em to 0.46 em', () => {
    const { fontSize, lineHeight } = arabicTextVariants.title;

    expect(lineHeight).toBeGreaterThanOrEqual(Math.ceil(fontSize * (0.823 + 0.46)));
  });

  it('asks for no file that no role writes with', () => {
    const written = new Set(VARIANTS.map((variant) => arabicTextVariants[variant].fontFamily));

    expect([...written].sort()).toEqual(Object.values(arabicFonts).sort());
  });

  it('has names of its own, which the Latin faces do not take', () => {
    const latin = new Set<string>(Object.values(fonts));

    expect(Object.values(arabicFonts).filter((name) => latin.has(name))).toEqual([]);
  });
});

describe('what writes a text', () => {
  it('is the Latin face when it has no Arabic letter, whatever the language', () => {
    expect(writingOf('Cahier', false)).toBe('latin');
    expect(writingOf('2 498,000 TND', true)).toBe('latin');
  });

  it('is the font of the phone while the Arabic faces are not there', () => {
    expect(writingOf('دفتر', false)).toBe('phone');
  });

  it.each(['دفتر', 'CP-A الياسمين', 'الفاتورة 2026-0042'])(
    'is the Arabic face for « %s » once it is there',
    (text) => {
      expect(writingOf(text, true)).toBe('arabic');
    },
  );
});

describe('the style of a role', () => {
  it('is the embedded Latin face, with its spacing', () => {
    expect(faceOf('title', 'latin')).toEqual({
      fontFamily: 'Fraunces-SemiBold',
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: textVariants.title.letterSpacing,
    });
    expect(faceOf('body', 'latin')).toEqual({
      fontFamily: 'PublicSans-Regular',
      fontSize: 16,
      lineHeight: 24,
    });
  });

  it('is a weight and taller lines for the font of the phone, which has no face of ours', () => {
    expect(faceOf('title', 'phone')).toEqual({
      fontWeight: '600',
      fontSize: 28,
      lineHeight: 43,
      letterSpacing: 0,
    });
    expect(faceOf('body', 'phone')).toEqual({
      fontWeight: '400',
      fontSize: 16,
      lineHeight: 30,
      letterSpacing: 0,
    });
  });

  it('is the embedded Arabic face, whose letters nothing spaces', () => {
    expect(faceOf('title', 'arabic')).toEqual({
      fontFamily: 'MarkaziText-SemiBold',
      fontSize: 32,
      lineHeight: 46,
      letterSpacing: 0,
    });
    expect(faceOf('label', 'arabic')).toEqual({
      fontFamily: 'IBMPlexSansArabic-Medium',
      fontSize: 16,
      lineHeight: 30,
      letterSpacing: 0,
    });
  });

  it.each(VARIANTS)('keeps the lines of a %s when its Arabic face arrives', (variant) => {
    if (variant === 'title') return;

    expect(faceOf(variant, 'arabic').lineHeight).toBe(faceOf(variant, 'phone').lineHeight);
    expect(faceOf(variant, 'arabic').fontSize).toBe(faceOf(variant, 'phone').fontSize);
  });
});
