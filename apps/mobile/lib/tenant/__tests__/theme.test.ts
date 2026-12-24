/** The colours of the app, from the look of the school that uses it. */
import { DEFAULT_BRAND, brandOf } from '@ecole-saas/shared';
import { DEFAULT_THEME } from '@klasso/ui-mobile';

import { SCHOOL_COLOURS } from '../school-colours';
import { themeOf } from '../theme';

it('is that of Klasso on a phone while the school has not chosen a colour', () => {
  expect(themeOf(DEFAULT_BRAND)).toEqual(DEFAULT_THEME);
  // The colour of nobody, that was stored with a logo until December 2026.
  expect(themeOf(brandOf({ primaryColor: '#4f46e5' }))).toEqual(DEFAULT_THEME);
});

it('is painted with the colour of the school', () => {
  expect(themeOf({ ...DEFAULT_BRAND, primaryColor: '#0f766e' })).toMatchObject({
    primary: '#0f766e',
    onPrimary: '#ffffff',
  });
});

it.each(Object.entries(SCHOOL_COLOURS))(
  'shows the colour that was touched at the first setup (%s)',
  (_name, colour) => {
    expect(themeOf(brandOf({ primaryColor: colour })).primary).toBe(colour);
  },
);
