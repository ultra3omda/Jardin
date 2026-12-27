import { readFileSync } from 'node:fs';

import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { contrastRatio, hslTripletToHex, paintOver } from '@/components/ui/__tests__/css-colours';

import { brandVariables, buildBrandStyleTag, isDarkened } from '../brand-style-tag';

const TEXT = 4.5;
const FOCUS_RING = 3;
const PAGE_BACKGROUND = '#f4f4ef';

/** The colours the browser ends up with for a school that chose `colors`. */
function brandColours(colors: { primaryColor?: string; secondaryColor?: string }) {
  const css = buildBrandStyleTag({ ...DEFAULT_BRAND, ...colors });
  return Object.fromEntries(
    Array.from(css.matchAll(/--([\w-]+): ([^;]+);/g), ([, name, triplet]) => [
      name,
      hslTripletToHex(triplet),
    ]),
  );
}

/** 5832 colours, from black to white through every hue. */
const LEVELS = Array.from({ length: 18 }, (_, i) => (i * 15).toString(16).padStart(2, '0'));
const ANY_COLOUR = LEVELS.flatMap((r) => LEVELS.flatMap((g) => LEVELS.map((b) => `#${r}${g}${b}`)));

describe('buildBrandStyleTag', () => {
  it('leaves to the style sheet what the school did not choose', () => {
    expect(brandColours({})).toEqual({});
    expect(Object.keys(brandColours({ primaryColor: '#7a30ff' }))).toEqual([
      'primary',
      'primary-foreground',
      'primary-text',
      'ring',
    ]);
    expect(Object.keys(brandColours({ secondaryColor: '#7a30ff' }))).toEqual([
      'secondary',
      'secondary-foreground',
    ]);
  });

  it('starts from the colours of the style sheet: the settings show what is on the screen', () => {
    const styles = readFileSync('app/globals.css', 'utf8');
    const inStyleSheet = (name: string) =>
      hslTripletToHex(styles.match(new RegExp(`--${name}: ([^;]+);`))![1]);

    expect(inStyleSheet('primary')).toBe(DEFAULT_BRAND.primaryColor);
    expect(inStyleSheet('secondary')).toBe(DEFAULT_BRAND.secondaryColor);
  });

  it('writes in white on a dark secondary colour', () => {
    const brand = brandColours({ secondaryColor: '#1e2b4b' });
    expect(brand['secondary-foreground']).toBe('#ffffff');
    expect(contrastRatio(brand['secondary-foreground'], brand.secondary)).toBeGreaterThan(TEXT);
  });

  it('writes in black on a pale brand colour', () => {
    const brand = brandColours({ primaryColor: '#facc15' });
    expect(brand['primary-foreground']).toBe('#000000');
  });

  it('keeps buttons, links, chips and focus rings readable whatever colour a school picks', () => {
    const unreadable = ANY_COLOUR.filter((color) => {
      const brand = brandColours({ primaryColor: color, secondaryColor: color });
      const link = brand['primary-text'];
      return (
        contrastRatio(brand['primary-foreground'], brand.primary) < TEXT ||
        contrastRatio(brand['secondary-foreground'], brand.secondary) < TEXT ||
        contrastRatio(link, PAGE_BACKGROUND) < TEXT ||
        contrastRatio(link, paintOver(brand.primary, 0.1, '#ffffff')) < TEXT ||
        contrastRatio(brand.ring, PAGE_BACKGROUND) < FOCUS_RING
      );
    });
    expect(unreadable).toEqual([]);
  });

  it('uses the exact brand colour for links when it is readable', () => {
    const brand = brandColours({ primaryColor: '#4f46e5' });
    expect(brand['primary-text']).toBe(brand.primary);
    expect(brand.ring).toBe(brand.primary);
  });

  it('writes nothing but numbers, so a colour can never break out of the style tag', () => {
    const css = buildBrandStyleTag({ ...DEFAULT_BRAND, primaryColor: '#FACC15' });
    expect(css).toMatch(/^:root \{( --[a-z-]+: \d{1,3} \d{1,3}% \d{1,3}%;)+ \}$/);
  });

  it('refuses anything that is not a colour', () => {
    const attack = { ...DEFAULT_BRAND, primaryColor: 'red;}</style><script>' };
    expect(() => buildBrandStyleTag(attack)).toThrow();
  });
});

describe('brandVariables', () => {
  const of = (primaryColor: string) => brandVariables({ ...DEFAULT_BRAND, primaryColor });

  it('gives one element what the style tag gives the whole page', () => {
    const brand = { ...DEFAULT_BRAND, primaryColor: '#7a30ff', secondaryColor: '#16213a' };
    const written = Object.entries(brandVariables(brand)).map(
      ([name, triplet]) => ` ${name}: ${triplet};`,
    );
    expect(`:root {${written.join('')} }`).toBe(buildBrandStyleTag(brand));
  });

  it('gives nothing for the colours of Klasso: the style sheet has them', () => {
    expect(brandVariables(DEFAULT_BRAND)).toEqual({});
  });

  it('writes nothing, and does not break, for a school that chose no colour at all', () => {
    // `Tenant.brand` holds only what the school chose: its page of colours opens with it.
    expect(brandVariables({} as TenantBrand)).toEqual({});
    expect(brandVariables({ logoUrl: null } as TenantBrand)).toEqual({});
  });

  it('keeps the one colour a school chose, and leaves out one that is not a colour', () => {
    const one = brandVariables({ primaryColor: '#123456' } as TenantBrand);
    expect(Object.keys(one)).toContain('--primary');
    expect(Object.keys(one)).not.toContain('--secondary');
    expect(brandVariables({ primaryColor: 'teal' } as unknown as TenantBrand)).toEqual({});
    expect(isDarkened(brandVariables(DEFAULT_BRAND))).toBe(false);
  });

  it.each([
    ['#facc15', true, 'too pale for white text on a button'],
    ['#12908f', true, 'too pale to be read as a link'],
    ['#4f46e5', false, 'read as it is'],
  ])('says whether %s is darkened: %s, %s', (colour, darkened) => {
    expect(isDarkened(of(colour))).toBe(darkened);
  });
});
