jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));

import { getLocales, type Locale } from 'expo-localization';

import i18n from '@/lib/i18n';
import { cleanAmount, typedAmount } from '../money';

/** The key that a phone offers for the decimals: that of its region, whatever the app is in. */
const withKey = (decimalSeparator: string | null) =>
  jest.mocked(getLocales).mockReturnValue([{ decimalSeparator } as Locale]);

/** What is left in the field once each key was pressed: it is handed the whole text every time. */
const pressed = (keys: string) =>
  Array.from(keys).reduce((text, key) => cleanAmount(text + key), '');

beforeEach(() => withKey(null));
afterEach(() => i18n.changeLanguage('fr'));

it.each([
  ['fr', '120,500'],
  ['en', '120.500'],
  ['es', '120,500'],
  ['ar', '120,500'],
])('shows in %s how to type an amount: %s', async (language, example) => {
  await i18n.changeLanguage(language);

  expect(typedAmount(120.5)).toBe(example);
});

it.each([
  ['fr', '1450,500', '1450,500'],
  ['fr', '1450.500', '1450,500'],
  ['en', '1,450.500', '1,450.500'],
  ['es', '1.450,500', '1.450,500'],
  ['ar', '1.450,500', '1.450,500'],
  // ١٤٥٠٫٥٠٠, from an Arabic keyboard
  ['ar', '\u0661\u0664\u0665\u0660\u066b\u0665\u0660\u0660', '1450,500'],
  // A second decimal sign is a slip of the finger, and a letter comes from what was pasted.
  ['fr', '1,2,3', '1,23'],
  ['en', '1.2,3', '1.23'],
  ['fr', '1 450,500 TND', '1450,500'],
  ['fr', '12,', '12,'],
])('keeps in %s « %s » as « %s »', async (language, typed, kept) => {
  await i18n.changeLanguage(language);

  expect(cleanAmount(typed)).toBe(kept);
  expect(pressed(typed)).toBe(kept);
});

it.each([
  ['en', ',', '120.500'],
  ['es', '.', '120,500'],
  ['ar', '.', '120,500'],
])(
  'writes the decimals in %s with the only key of a phone, « %s »',
  async (language, key, kept) => {
    withKey(key);
    await i18n.changeLanguage(language);

    expect(pressed(`120${key}500`)).toBe(kept);
  },
);
