/** A forgotten password: the e-mail that leads to a new one is asked for in the app. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ForgotPasswordScreen from '@/app/(auth)/forgot-password';
import { deleteTenantSlug, saveTenantSlug } from '@/lib/auth/secure-storage';
import i18n from '@/lib/i18n';
import { useTenantStore } from '@/lib/tenant/store';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { empty, installFakeApi, json, networkDown, type FakeApi } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { render, type Screen } from '@/lib/test-utils/render';

const FORGOT = 'POST /api/auth/password/forgot';
const ADDRESS = 'Adresse e-mail';
const SEND = 'Envoyer le lien';

let screen: Screen;

async function open(answer: () => Response | Promise<Response> = () => empty(204)): Promise<FakeApi> {
  const api = installFakeApi({ [FORGOT]: answer });
  visit('/forgot-password');
  screen = await render(<ForgotPasswordScreen />);
  return api;
}

async function ask(address: string): Promise<void> {
  await screen.type(ADDRESS, address);
  await screen.press(SEND);
}

beforeAll(() => i18n.changeLanguage('fr'));
afterEach(async () => {
  useTenantStore.getState().clear();
  await deleteTenantSlug();
  await i18n.changeLanguage('fr');
});

it('asks the API for the e-mail, without a session, and says that it left', async () => {
  const api = await open();

  await ask('  parent@ecole.test ');

  const [call] = api.callsTo(FORGOT);
  expect(call?.body).toEqual({ email: 'parent@ecole.test' });
  expect(call?.authorization).toBeNull();
  expect(screen.shows('E-mail envoyé')).toBe(true);
  // The same whether the address has an account or not: anybody can type one.
  expect(screen.shows('Si un compte existe à cette adresse')).toBe(true);
  expect(screen.shows('Regardez dans les courriers indésirables')).toBe(true);
});

it('asks for the account of the school whose code was given on this phone', async () => {
  await saveTenantSlug('les-jasmins');
  const api = installFakeApi({
    [FORGOT]: () => empty(204),
    'GET /api/public/tenant-brand/les-jasmins': () => json(200, { name: 'Les Jasmins', brand: {} }),
  });
  visit('/forgot-password');
  screen = await render(<ForgotPasswordScreen />);

  await ask('parent@ecole.test');

  expect(api.callsTo(FORGOT)[0]?.body).toEqual({
    email: 'parent@ecole.test',
    tenantSlug: 'les-jasmins',
  });
});

it.each(['parent', 'parent@ecole', ''])(
  'says under the field that « %s » is not an address, and sends nothing',
  async (typed) => {
    const api = await open();

    await ask(typed);

    expect(screen.byRole('alert').children.join('')).toBe(
      'Écrivez une adresse e-mail complète, avec son @.',
    );
    expect(api.calls).toHaveLength(0);
  },
);

it('says the same when the API is the one that refuses the address', async () => {
  await open(() => json(400, { message: ['email must be an email'] }));

  await ask('parent@ecole.t');

  expect(screen.shows('Écrivez une adresse e-mail complète')).toBe(true);
  expect(screen.shows('E-mail envoyé')).toBe(false);
});

it.each([
  ['no network', networkDown, 'Vérifiez votre connexion internet'],
  ['too many requests', () => json(429, {}), 'Patientez un moment'],
  ['a server that is restarting', () => json(502, {}), 'momentanément indisponible'],
])('says what to do about %s, and keeps the address', async (_, answer, advice) => {
  await open(answer);

  await ask('parent@ecole.test');

  expect(screen.byRole('alert').props.children).toBeTruthy();
  expect(screen.shows(advice)).toBe(true);
  expect(screen.field(ADDRESS).props.value).toBe('parent@ecole.test');
});

it('lets another address be written after the first one', async () => {
  const api = await open();
  await ask('parent@ecole.test');

  await screen.press('Écrire une autre adresse');
  await ask('autre@ecole.test');

  expect(api.callsTo(FORGOT).map(({ body }) => body)).toEqual([
    { email: 'parent@ecole.test' },
    { email: 'autre@ecole.test' },
  ]);
});

it('leads back to the sign-in', async () => {
  await open();

  await screen.press('Retour à la connexion');

  expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
});

it('is written in Arabic, before and after the e-mail has left', async () => {
  await i18n.changeLanguage('ar');
  await open();
  expect(latinWordsOn(screen)).toEqual([]);

  await screen.type(i18n.t('auth.email'), 'parent@ecole.test');
  await screen.press(i18n.t('auth.forgot.send'));

  expect(screen.shows('تمّ إرسال البريد')).toBe(true);
  expect(latinWordsOn(screen)).toEqual([]);
});
