jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import i18n from '@/lib/i18n';
import { typedAmount } from '../money';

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
