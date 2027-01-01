/** What somebody does with their own account on the phone: a new password, or its end. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import ProfileScreen from '@/app/(app)/profile';
import { SessionGate } from '@/components/auth/session-gate';
import { getRefreshToken, getSavedTenantSlug, saveTenantSlug } from '@/lib/auth/secure-storage';
import { endSession, openSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import type { AuthUser } from '@/lib/auth/types';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { empty, installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const CHANGE = 'POST /api/users/me/password';
const CLOSE = 'POST /api/users/me/delete';
const CURRENT = 'celui de la rentrée';
const CHOSEN = 'un-mot-de-passe-long';
const wrongPassword = () => json(401, { code: 'CURRENT_PASSWORD_INVALID' });

let screen: Screen;

async function openProfileOf(user: AuthUser) {
  await openSession(sessionOf(user, 'current'));
  await saveTenantSlug('les-jasmins');
  visit('/profile');
  screen = await render(
    <WithQueries>
      <SessionGate allow="ready">
        <ProfileScreen />
      </SessionGate>
    </WithQueries>,
  );
}

beforeEach(() => openProfileOf(PARENT));

afterEach(() => endSession(null));

const isSignedIn = () => useAuthStore.getState().user?.id === PARENT.id;

describe('a new password', () => {
  async function choose(typed: { current?: string; chosen?: string; again?: string } = {}) {
    const { current = CURRENT, chosen = CHOSEN, again } = typed;
    await screen.press('Changer le mot de passe');
    await screen.type('Mot de passe actuel', current);
    await screen.type('Nouveau mot de passe', chosen);
    await screen.type('Confirmez le mot de passe', again ?? chosen);
    await screen.pressInDialog('Changer le mot de passe');
  }

  it('closes every session: the person signs in again with it', async () => {
    const api = installFakeApi({ [CHANGE]: () => empty(204) });

    await choose();

    expect(api.callsTo(CHANGE).map(({ body }) => body)).toEqual([
      { currentPassword: CURRENT, newPassword: CHOSEN },
    ]);
    expect(useAuthStore.getState()).toMatchObject({ user: null, endReason: 'password-changed' });
    expect(router.replace).toHaveBeenLastCalledWith('/(auth)/login');
  });

  it.each([
    ['without the current one', { current: '' }, 'Écrivez votre mot de passe actuel.'],
    ['when it is too short', { chosen: 'trop court' }, 'Écrivez au moins 12 caractères.'],
    [
      'when it is not typed twice the same',
      { again: 'un-autre-mot-de-passe' },
      'Les deux mots de passe sont différents.',
    ],
  ])('is not sent %s', async (_when, typed, said) => {
    const api = installFakeApi({ [CHANGE]: () => empty(204) });

    await choose(typed);

    expect(screen.shows(said)).toBe(true);
    expect(api.calls).toHaveLength(0);
  });

  it('keeps what was typed when the current one is wrong', async () => {
    installFakeApi({ [CHANGE]: wrongPassword });

    await choose();

    expect(screen.shows('Le mot de passe actuel est incorrect.')).toBe(true);
    expect(screen.field('Nouveau mot de passe').props.value).toBe(CHOSEN);
    expect(isSignedIn()).toBe(true);
  });

  it('can be read while it is typed', async () => {
    const isHidden = () => screen.field('Nouveau mot de passe').props.secureTextEntry;
    await screen.press('Changer le mot de passe');
    expect(isHidden()).toBe(true);

    await screen.press('Afficher les mots de passe');
    expect(isHidden()).toBe(false);

    await screen.press('Masquer les mots de passe');
    expect(isHidden()).toBe(true);
  });
});

describe('the end of an account', () => {
  async function close(password = CURRENT) {
    await screen.press('Supprimer mon compte');
    expect(screen.shows('vous ne pourrez plus entrer dans Klasso')).toBe(true);
    await screen.type('Votre mot de passe actuel', password);
    await screen.pressInDialog('Supprimer mon compte');
  }

  it('takes the password, and leaves nothing on the phone', async () => {
    const api = installFakeApi({ [CLOSE]: () => empty(204) });

    await close();

    expect(api.callsTo(CLOSE).map(({ body }) => body)).toEqual([{ currentPassword: CURRENT }]);
    expect(useAuthStore.getState()).toMatchObject({ user: null, endReason: 'account-deleted' });
    expect(await getRefreshToken()).toBeNull();
    expect(await getSavedTenantSlug()).toBeNull();
    expect(router.replace).toHaveBeenLastCalledWith('/(auth)/login');
  });

  const STAFF_FILE = 'Votre contrat et vos congés restent au dossier';

  it('says to an employee, and to nobody else, what the school keeps of their work', async () => {
    await screen.press('Supprimer mon compte');
    expect(screen.shows(STAFF_FILE)).toBe(false);

    screen.unmount();
    await openProfileOf(TEACHER);
    await screen.press('Supprimer mon compte');
    expect(screen.shows(STAFF_FILE)).toBe(true);
    expect(screen.shows('la direction est prévenue')).toBe(true);
  });

  it('is not sent without the password', async () => {
    const api = installFakeApi({ [CLOSE]: () => empty(204) });

    await close('');

    expect(screen.shows('Écrivez votre mot de passe actuel.')).toBe(true);
    expect(api.calls).toHaveLength(0);
  });

  it.each([
    ['the password is wrong', wrongPassword, 'Le mot de passe actuel est incorrect.'],
    [
      'the school would have nobody to run it',
      () => json(409, { code: 'LAST_ADMIN' }),
      'Un établissement doit garder au moins un administrateur.',
    ],
  ])('does not come when %s', async (_why, refusal, said) => {
    installFakeApi({ [CLOSE]: refusal });

    await close();

    expect(screen.shows(said)).toBe(true);
    expect(isSignedIn()).toBe(true);
  });
});
