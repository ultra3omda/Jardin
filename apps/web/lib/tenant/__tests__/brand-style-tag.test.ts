import { DEFAULT_BRAND } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { contrastRatio, hslTripletToHex, paintOver } from '@/components/ui/__tests__/css-colours';

import { buildBrandStyleTag } from '../brand-style-tag';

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
  it('writes in white on the dark secondary colour of the default theme', () => {
    const brand = brandColours({});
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
