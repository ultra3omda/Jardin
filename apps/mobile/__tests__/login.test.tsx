/**
 * What the login says when it does not open the app: why, and what to do.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Linking } from 'react-native';
import LoginScreen from '@/app/(auth)/login';
import i18n from '@/lib/i18n';
import { getSavedTenantSlug, saveTenantSlug, deleteTenantSlug } from '@/lib/auth/secure-storage';
import { endSession, openSession } from '@/lib/auth/session';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

let screen: Screen;

beforeAll(() => i18n.changeLanguage('fr'));

async function open(): Promise<void> {
  visit('/login');
  screen = await render(<LoginScreen />);
}

async function signIn(): Promise<void> {
  await screen.type('Adresse email', PARENT.email);
  await screen.type('Mot de passe', 'un mot de passe');
  await screen.press('Se connecter');
}

afterEach(() => endSession(null));

describe('a login that fails', () => {
  it.each([
    ['a wrong password', () => json(401, {}), 'Email ou mot de passe incorrect'],
    [
      'an account that has to wait',
      () => json(403, { code: 'ACCOUNT_TEMPORARILY_LOCKED' }),
      'Réessayez dans quelques minutes',
    ],
    [
      'an address that was never confirmed',
      () => json(403, { code: 'EMAIL_NOT_VERIFIED' }),
      'Ouvrez le lien de confirmation',
    ],
    ['too many requests', () => json(429, {}), 'Patientez une minute'],
    ['no network', networkDown, 'Vérifiez votre connexion internet'],
    ['a server that is restarting', () => json(502, {}), 'momentanément indisponible'],
  ])('says what to do about %s', async (_, answer, advice) => {
    await open();
    installFakeApi({ 'POST /api/auth/login': answer });

    await signIn();

    expect(screen.byRole('alert').props.children).toBeTruthy();
    expect(screen.shows(advice)).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('leads to the page of the site where a password is chosen again', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await open();

    await screen.press('Mot de passe oublié ?', 'link');

    expect(openUrl).toHaveBeenCalledWith('http://localhost:3000/fr/forgot-password');
  });
});

describe('the demonstration accounts', () => {
  it('say that what is written there is shared, and erased every night', async () => {
    await open();
    expect(screen.shows("effacées chaque nuit : n'entrez aucune donnée réelle")).toBe(true);
  });
});

describe('a session that ended by itself', () => {
  it('is explained, until the person signs in again', async () => {
    await openSession(sessionOf(PARENT, 'current'));
    await endSession('expired');
    await open();
    expect(screen.shows('Votre session a expiré, reconnectez-vous.')).toBe(true);

    installFakeApi({ 'POST /api/auth/login': () => json(401, {}) });
    await signIn();

    expect(screen.shows('Votre session a expiré')).toBe(false);
  });

  it.each([null, 'logout' as const])('is not mentioned otherwise (%s)', async (reason) => {
    await endSession(reason);
    await open();

    expect(screen.shows('Votre session a expiré')).toBe(false);
  });
});

describe('a school whose code was given on this device', () => {
  const BRAND = 'GET /api/public/tenant-brand/les-jasmins';
  const LOGIN = 'POST /api/auth/login';
  const ELSEWHERE = 'Chercher mon compte dans un autre établissement';

  beforeEach(() => saveTenantSlug('les-jasmins'));
  afterEach(() => deleteTenantSlug());

  const answerOf = (response: Response) => (): Response | Promise<Response> => response;

  /** The login of the school; `answer` tells what the server says to an attempt. */
  async function openForSchool(answer = answerOf(json(200, sessionOf(PARENT, 'new')))) {
    const api = installFakeApi({
      [BRAND]: () => json(200, { name: 'Les Jasmins', brand: { primaryColor: '#0f766e' } }),
      [LOGIN]: answer,
    });
    await open();
    return api;
  }

  it('is named on the login, even after the app was closed, and gets the login', async () => {
    const api = await openForSchool();
    expect(screen.shows('Les Jasmins')).toBe(true);

    await signIn();

    expect(api.callsTo(LOGIN).map(({ body }) => body)).toEqual([
      expect.objectContaining({ email: PARENT.email, tenantSlug: 'les-jasmins' }),
    ]);
  });

  it('can be left when it does not know the person', async () => {
    let isKnown = false;
    const api = await openForSchool(() =>
      isKnown ? json(200, sessionOf(PARENT, 'new')) : json(401, {}),
    );
    await signIn();
    expect(screen.shows('Email ou mot de passe incorrect pour Les Jasmins.')).toBe(true);

    isKnown = true;
    await screen.press(ELSEWHERE, 'link');

    const [, second] = api.callsTo(LOGIN);
    expect(second?.body).toEqual({ email: PARENT.email, password: 'un mot de passe' });
    expect(router.replace).toHaveBeenCalled();
    expect(await getSavedTenantSlug()).toBeNull();
  });

  it('is kept when the login failed for another reason', async () => {
    await openForSchool(networkDown);

    await signIn();

    expect(screen.allByRole('link', ELSEWHERE)).toHaveLength(0);
    expect(await getSavedTenantSlug()).toBe('les-jasmins');
  });

  it('is forgotten once another code is asked for', async () => {
    await openForSchool();

    await screen.press('Changer de code établissement', 'link');

    expect(router.replace).toHaveBeenCalledWith('/(onboarding)/school-code');
    expect(await getSavedTenantSlug()).toBeNull();
    expect(screen.shows('Les Jasmins')).toBe(false);
  });

  it('gets the login even when its name could not be read', async () => {
    const api = installFakeApi({
      [BRAND]: networkDown,
      [LOGIN]: () => json(200, sessionOf(PARENT, 'new')),
    });
    await open();

    await signIn();

    expect(api.callsTo(LOGIN)[0]?.body).toMatchObject({ tenantSlug: 'les-jasmins' });
  });
});
