import { describe, expect, it } from 'vitest';

import { brandOf, DEFAULT_BRAND, isHexColor, textOn } from './tenant-brand';

const LOGO = 'https://files.klasso.test/tenants/t1/logo/1.png';
/** What was kept, until December 2026, for a school that had only added its logo. */
const FORMER_LOOK = {
  primaryColor: '#4f46e5',
  primaryHover: '#4338ca',
  secondaryColor: '#1e1b4b',
  emailHeaderColor: '#4f46e5',
  faviconUrl: null,
  customDomain: null,
};

describe('The look of a school', () => {
  it.each([null, undefined, {}, [], 'indigo', 3])('is the one of Klasso for %j', (kept) => {
    expect(brandOf(kept)).toEqual(DEFAULT_BRAND);
  });

  it('is what the school chose, over the one of Klasso', () => {
    expect(brandOf({ primaryColor: '#7A30FF', logoUrl: LOGO })).toEqual({
      ...DEFAULT_BRAND,
      primaryColor: '#7A30FF',
      logoUrl: LOGO,
    });
  });

  it('forgets the former colours of Klasso, which nobody chose', () => {
    expect(brandOf({ ...FORMER_LOOK, logoUrl: LOGO })).toEqual({ ...DEFAULT_BRAND, logoUrl: LOGO });
  });

  it('keeps the colours that were chosen beside them', () => {
    expect(brandOf({ ...FORMER_LOOK, secondaryColor: '#5012c4' })).toEqual({
      ...DEFAULT_BRAND,
      secondaryColor: '#5012c4',
    });
  });

  it.each(['#fff', 'red', '', '#0b73750a', 12])(
    'leaves out %j, which no page can paint with',
    (primaryColor) => {
      expect(brandOf({ primaryColor })).toEqual(DEFAULT_BRAND);
    },
  );

  it('holds nothing else than a look', () => {
    expect(brandOf({ theme: 'dark' })).toEqual(DEFAULT_BRAND);
  });

  it('can always be painted', () => {
    const { primaryColor, primaryHover, secondaryColor, emailHeaderColor } = DEFAULT_BRAND;
    const colours = [primaryColor, primaryHover, secondaryColor, emailHeaderColor];
    expect(colours.filter((colour) => !isHexColor(colour))).toEqual([]);
  });
});

describe('The text on a colour', () => {
  it.each([
    ['#0b7375', '#ffffff'],
    ['#1e1b4b', '#ffffff'],
    ['#facc15', '#000000'],
    ['#ffffff', '#000000'],
  ])('is readable on %s', (background, text) => {
    expect(textOn(background)).toBe(text);
  });
});
