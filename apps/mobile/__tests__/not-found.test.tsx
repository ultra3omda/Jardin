/** An address of the app that leads to no screen. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import NotFoundScreen from '@/app/+not-found';
import i18n from '@/lib/i18n';
import { router } from '@/lib/test-utils/expo-router-mock';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { render } from '@/lib/test-utils/render';

afterEach(() => i18n.changeLanguage('fr'));

it('says that the page does not exist, and leads back to the start of the app', async () => {
  const screen = await render(<NotFoundScreen />);
  expect(screen.shows('Page introuvable')).toBe(true);

  await screen.press("Revenir à l'accueil");

  // The start page sends each person where they belong: the home page, or the login.
  expect(router.replace).toHaveBeenCalledWith('/');
});

it('is read in Arabic', async () => {
  await i18n.changeLanguage('ar');

  const screen = await render(<NotFoundScreen />);

  expect(screen.shows('الصفحة غير موجودة')).toBe(true);
  expect(latinWordsOn(screen)).toEqual([]);
});
