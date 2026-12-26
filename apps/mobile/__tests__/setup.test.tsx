/** The first screen of a director whose school has just been created. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { StyleSheet, type ViewStyle } from 'react-native';
import { buildTheme } from '@klasso/ui-mobile';

import SetupScreen from '@/app/(onboarding)/setup';
import { endSession, openSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import i18n from '@/lib/i18n';
import { empty, installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { SCHOOL, TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import { SCHOOL_COLOURS } from '@/lib/tenant/school-colours';

const COMPLETE = 'POST /api/onboarding/complete';
const LOGOUT = 'POST /api/auth/logout';
let api: FakeApi;
let screen: Screen;

async function openSetup(): Promise<void> {
  await openSession({
    ...sessionOf({ ...TEACHER, role: 'SCHOOL_ADMIN' }, 'director'),
    tenant: { ...SCHOOL, status: 'PENDING_ONBOARDING', onboardingCompleted: false },
  });
  api = installFakeApi({ [COMPLETE]: () => json(200, { completed: true }) });
  screen = await render(
    <WithQueries>
      <SetupScreen />
    </WithQueries>,
  );
}

afterEach(async () => {
  await endSession(null);
  await i18n.changeLanguage('fr');
});

it('proposes the name given at the creation, and opens the app with it', async () => {
  await openSetup();
  expect(screen.field("Nom de l'établissement").props.value).toBe(SCHOOL.name);

  await screen.press('Ouvrir mon application');

  expect(api.callsTo(COMPLETE)[0]?.body).toEqual({ name: SCHOOL.name });
  // The school is saved: it is said first, and the app opens when the director asks.
  expect(screen.shows('Votre établissement est prêt')).toBe(true);
  expect(useAuthStore.getState().tenant?.onboardingCompleted).toBe(false);

  await screen.press('Ouvrir Klasso');

  expect(useAuthStore.getState().tenant).toMatchObject({
    onboardingCompleted: true,
    status: 'ACTIVE',
  });
});

it('gives the school the colour that was touched', async () => {
  await openSetup();
  await screen.press('Vert', 'radio');
  expect(screen.byRole('radio', 'Vert').props.accessibilityState).toMatchObject({ checked: true });

  await screen.type("Nom de l'établissement", '  Les Petits Génies ');
  await screen.press('Ouvrir mon application');

  const { name, brand } = api.callsTo(COMPLETE)[0]?.body as {
    name: string;
    brand: { primaryColor: string };
  };
  expect(name).toBe('Les Petits Génies');
  expect(brand.primaryColor).toMatch(/^#[0-9a-f]{6}$/);

  await screen.press('Ouvrir Klasso');

  expect(useAuthStore.getState().tenant).toMatchObject({ name, brand });
});

it('shows what the colour touched does to a real button and to a chip', async () => {
  await openSetup();
  const painted = () =>
    screen.root
      .findAll(({ type }) => (type as unknown) === 'View')
      .map((view) => StyleSheet.flatten(view.props.style as ViewStyle)?.backgroundColor);
  const inGreen = () => painted().filter((colour) => colour === SCHOOL_COLOURS.green);
  // The round that is touched to choose it.
  expect(inGreen()).toHaveLength(1);

  await screen.press('Vert', 'radio');

  expect(screen.shows('Aperçu')).toBe(true);
  expect(inGreen()).toHaveLength(2);
  expect(painted()).toContain(buildTheme(SCHOOL_COLOURS.green).primaryTint);
  // It only shows: a screen reader skips it, and the keyboard does not stop on it.
  const example = screen.byRole('button', 'Enregistrer');
  expect(example.props.focusable).toBe(false);
  let isSkipped = false;
  for (let around = example.parent; around; around = around.parent) {
    isSkipped ||= around.props['aria-hidden'] === true && around.props.pointerEvents === 'none';
  }
  expect(isSkipped).toBe(true);
});

it('goes back to the colours of Klasso when the same one is touched again', async () => {
  await openSetup();
  await screen.press('Vert', 'radio');
  await screen.press('Vert', 'radio');

  await screen.press('Ouvrir mon application');

  expect(api.callsTo(COMPLETE)[0]?.body).toEqual({ name: SCHOOL.name });
});

it('does not send a school without a name', async () => {
  await openSetup();
  await screen.type("Nom de l'établissement", ' ');

  await screen.press('Ouvrir mon application');

  expect(screen.shows('en deux caractères au moins')).toBe(true);
  expect(api.calls).toHaveLength(0);
});

it('keeps what was typed when the server refuses', async () => {
  await openSetup();
  installFakeApi({ [COMPLETE]: () => json(500, { message: 'Internal server error' }) });
  await screen.type("Nom de l'établissement", 'Les Petits Génies');

  await screen.press('Ouvrir mon application');

  expect(screen.byRole('alert').children).not.toHaveLength(0);
  expect(screen.shows('Le serveur ne répond pas correctement.')).toBe(true);
  expect(screen.field("Nom de l'établissement").props.value).toBe('Les Petits Génies');
  expect(useAuthStore.getState().tenant?.onboardingCompleted).toBe(false);
});

it('lets out somebody who signed in with the wrong account', async () => {
  await openSetup();
  installFakeApi({
    'DELETE /api/users/me/push-token': () => empty(204),
    [LOGOUT]: () => empty(204),
  });

  await screen.press('Se déconnecter');

  expect(useAuthStore.getState()).toMatchObject({ user: null, endReason: 'logout' });
});

it('speaks the language of the phone', async () => {
  await i18n.changeLanguage('ar');
  await openSetup();

  expect(screen.shows('خصّص مؤسستك')).toBe(true);
  expect(screen.allByRole('radio').map((colour) => colour.props.accessibilityLabel)).toContain(
    'أخضر',
  );
});
