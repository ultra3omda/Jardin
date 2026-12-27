/**
 * What the login says when it does not open the app: why, and what to do.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Alert, StyleSheet, type ViewStyle } from 'react-native';
import { statusColors } from '@klasso/ui-mobile';
import LoginScreen from '@/app/(auth)/login';
import type { Locale } from '@/lib/auth/types';
import i18n, { setAppLanguage } from '@/lib/i18n';
import {
  deleteTenantSlug,
  getSavedLanguage,
  getSavedTenantSlug,
  saveTenantSlug,
} from '@/lib/auth/secure-storage';
import { endSession, openSession } from '@/lib/auth/session';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

let screen: Screen;

beforeAll(() => i18n.changeLanguage('fr'));

async function open(params?: { next: string }): Promise<void> {
  visit('/login', params);
  screen = await render(<LoginScreen />);
}

async function signIn(): Promise<void> {
  await screen.type(i18n.t('auth.email'), PARENT.email);
  await screen.type(i18n.t('auth.password'), 'un mot de passe');
  await screen.press(i18n.t('auth.submit'));
}

afterEach(() => endSession(null));

it('leads to the page that asked for it, with the list of its section behind', async () => {
  installFakeApi({ 'POST /api/auth/login': () => json(200, sessionOf(PARENT, 'new')) });
  await open({ next: '/messages/12' });

  await signIn();

  expect(router.replace.mock.calls).toEqual([['/messages/12', { withAnchor: true }]]);
});

describe('a login that fails', () => {
  it.each([
    ['a wrong password', () => json(401, {}), 'E-mail ou mot de passe incorrect'],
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
    ['too many requests', () => json(429, {}), 'Patientez un moment'],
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

  it('leads to the screen where the e-mail for a new password is asked for', async () => {
    await open();

    await screen.press('Mot de passe oublié ?');

    expect(router.push).toHaveBeenCalledWith('/(auth)/forgot-password');
  });
});

describe('a refusal', () => {
  const LOGIN = 'POST /api/auth/login';

  it('says a wrong password under the field where it is corrected, and to the field', async () => {
    await open();
    installFakeApi({ [LOGIN]: () => json(401, {}) });

    await signIn();

    const said = 'E-mail ou mot de passe incorrect. Vérifiez-les, ou demandez un nouveau mot de passe.';
    expect(screen.byRole('alert').children.join('')).toBe(said);
    expect(screen.field('Mot de passe').props.accessibilityHint).toBe(said);
    expect(screen.field('Adresse e-mail').props.value).toBe(PARENT.email);
  });

  it('asks to wait in a notice that is not an error, and leaves the fields as they are', async () => {
    await open();
    installFakeApi({ [LOGIN]: () => json(403, { code: 'ACCOUNT_TEMPORARILY_LOCKED' }) });

    await signIn();

    const notice = StyleSheet.flatten(screen.byRole('alert').props.style as ViewStyle);
    expect(notice.backgroundColor).toBe(statusColors.caution.bg);
    expect(screen.field('Mot de passe').props.accessibilityHint).toBeUndefined();
  });
});

describe('the name of the app', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    ['fr', 'Klasso'],
    ['ar', 'كلاسو'],
  ])('is written as people of that language read it: %s', async (language, name) => {
    await i18n.changeLanguage(language);

    await open();

    expect(screen.texts()).toContain(name);
  });
});

describe('the password', () => {
  it('can be read while it is typed', async () => {
    const isHidden = () => screen.field('Mot de passe').props.secureTextEntry;
    await open();
    expect(isHidden()).toBe(true);

    await screen.press('Afficher le mot de passe');

    expect(isHidden()).toBe(false);
    expect(screen.allByRole('button', 'Masquer le mot de passe')).toHaveLength(1);
  });
});

describe('the language of the account', () => {
  const LOGIN = 'POST /api/auth/login';
  const DEMO = 'POST /api/auth/demo-login';
  const accountIn = (locale: Locale) => () => json(200, sessionOf({ ...PARENT, locale }, 'new'));

  afterEach(async () => {
    jest.restoreAllMocks();
    await setAppLanguage('fr');
  });

  it('becomes the one of the app, once somebody has chosen it', async () => {
    installFakeApi({ [LOGIN]: accountIn('es') });
    await open();

    await signIn();

    expect(i18n.language).toBe('es');
    expect(getSavedLanguage()).toBe('es');
  });

  it('is left to the phone until then: every account starts in French', async () => {
    await setAppLanguage('en');
    installFakeApi({ [LOGIN]: accountIn('fr') });
    await open();

    await signIn();

    expect(router.replace).toHaveBeenCalled();
    expect(i18n.language).toBe('en');
  });

  it('is not taken from a demo account, which its visitors share', async () => {
    installFakeApi({ [DEMO]: accountIn('es') });
    await open();

    await screen.press('Parent');

    expect(router.replace).toHaveBeenCalled();
    expect(i18n.language).toBe('fr');
  });

  it('says to open the app again when its pages have to turn', async () => {
    const say = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    installFakeApi({ [LOGIN]: accountIn('ar') });
    await open();

    await signIn();

    expect(say).toHaveBeenCalledWith(i18n.t('profile.restart.title'), expect.any(String));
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

  it.each([
    [
      'password-changed',
      'Votre nouveau mot de passe est enregistré. Utilisez-le pour vous connecter.',
    ],
    ['account-deleted', 'Votre compte a été supprimé.'],
  ] as const)('is told from one that the person ended: %s', async (reason, said) => {
    await openSession(sessionOf(PARENT, 'current'));
    await endSession(reason);
    await open();

    expect(screen.shows(said)).toBe(true);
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
    expect(screen.shows('E-mail ou mot de passe incorrect pour Les Jasmins.')).toBe(true);

    isKnown = true;
    await screen.press(ELSEWHERE);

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

    await screen.press("Changer d'établissement");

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
