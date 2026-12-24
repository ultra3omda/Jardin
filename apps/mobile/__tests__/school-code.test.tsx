/** The code a school gives to its families and teachers: it dresses the login in its colours. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import SchoolCodeScreen from '@/app/(onboarding)/school-code';
import { getSavedTenantSlug, deleteTenantSlug } from '@/lib/auth/secure-storage';
import i18n from '@/lib/i18n';
import { useTenantStore } from '@/lib/tenant/store';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { render, type Screen } from '@/lib/test-utils/render';

const BRAND = 'GET /api/public/tenant-brand/les-jasmins';
const LOGIN_PAGE = '/(auth)/login';

let screen: Screen;

beforeEach(async () => {
  await i18n.changeLanguage('fr');
  visit('/school-code');
  screen = await render(<SchoolCodeScreen />);
});

afterEach(async () => {
  useTenantStore.getState().clear();
  await deleteTenantSlug();
});

async function give(code: string): Promise<void> {
  await screen.type('Code établissement', code);
  await screen.press('Continuer');
}

it('opens the login of the school, whatever the capitals and the spaces', async () => {
  installFakeApi({ [BRAND]: () => json(200, { name: 'Les Jasmins', brand: {} }) });

  await give(' Les-Jasmins ');

  expect(router.replace).toHaveBeenCalledWith(LOGIN_PAGE);
  expect(await getSavedTenantSlug()).toBe('les-jasmins');
  expect(useTenantStore.getState().name).toBe('Les Jasmins');
});

it.each([
  ['a code that no school has', () => json(404, {}), 'Aucun établissement avec ce code'],
  ['no network', networkDown, 'Vérifiez votre connexion internet'],
])('says what to do about %s, and stays there', async (_, answer, advice) => {
  installFakeApi({ [BRAND]: answer });

  await give('les-jasmins');

  expect(screen.shows(advice)).toBe(true);
  expect(router.replace).not.toHaveBeenCalled();
  expect(await getSavedTenantSlug()).toBeNull();
});

it('can be left without a code', async () => {
  await screen.press('Se connecter sans code', 'link');

  expect(router.replace).toHaveBeenCalledWith(LOGIN_PAGE);
});

it.each(['en', 'ar', 'es'])('is written in the language of the phone (%s)', async (language) => {
  await screen.run(async () => {
    await i18n.changeLanguage(language);
  });

  expect(screen.texts().join(' ')).not.toMatch(/établissement|Continuer/);
});
