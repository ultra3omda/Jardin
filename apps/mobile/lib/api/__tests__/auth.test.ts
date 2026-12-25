/** Opening and closing a session from the screens: login, demo login, logout, new password. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
}));

import { unregisterForNotificationsAsync } from 'expo-notifications';
import { Platform } from 'react-native';
import { getRefreshToken, getSavedTenantSlug, saveTenantSlug } from '@/lib/auth/secure-storage';
import { endSession, openSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import { queryClient } from '@/lib/query-client';
import { useTenantStore } from '@/lib/tenant/store';
import {
  empty,
  installFakeApi,
  json,
  networkDown,
  silence,
  type ApiCall,
} from '@/lib/test-utils/fake-api';
import { resetSecureStore } from '@/lib/test-utils/memory-secure-store';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import { changePassword, login, logout } from '../auth';
import { fetchApi } from '../client';
import { demoLogin } from '../demo-login';

const SESSION = sessionOf(TEACHER, 'current');
const RENEWED = sessionOf(TEACHER, 'renewed');

const route = ({ method, path }: ApiCall) => `${method} ${path}`;

async function expectNothingLeftOnTheDevice(): Promise<void> {
  expect(await getRefreshToken()).toBeNull();
  expect(await getSavedTenantSlug()).toBeNull();
  expect(useAuthStore.getState()).toMatchObject({ user: null, tenant: null, accessToken: null });
  expect(useTenantStore.getState()).toMatchObject({ slug: null, name: null });
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
}

beforeEach(async () => {
  resetSecureStore();
  jest.mocked(unregisterForNotificationsAsync).mockClear();
  await openSession(SESSION);
});

afterEach(async () => {
  await endSession(null);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('logging in', () => {
  it.each([
    ['login', () => login({ email: 'a@ecole.test', password: 'secret' }), 'POST /api/auth/login'],
    ['demo login', () => demoLogin('teacher-primary'), 'POST /api/auth/demo-login'],
  ])(
    '%s opens the session: later calls are authenticated and the token is stored',
    async (_, open, path) => {
      await endSession(null);
      const api = installFakeApi({
        [path]: () => json(200, SESSION),
        'GET /api/classes': () => json(200, []),
      });

      await open();
      await fetchApi('/api/classes');

      expect(api.callsTo('GET /api/classes')[0]?.authorization).toBe(
        `Bearer ${SESSION.accessToken}`,
      );
      expect(useAuthStore.getState().user?.id).toBe(TEACHER.id);
      expect(await getRefreshToken()).toBe(SESSION.refreshToken);
    },
  );
});

describe('logging out', () => {
  beforeEach(async () => {
    await saveTenantSlug('les-jasmins');
    queryClient.setQueryData(['students'], [{ firstName: 'Yasmine' }]);
  });

  it('stops push alerts, closes the server session, then empties the device', async () => {
    const api = installFakeApi({
      'DELETE /api/users/me/push-token': () => empty(204),
      'POST /api/auth/logout': () => empty(204),
    });

    await logout();

    expect(api.calls.map(route)).toEqual([
      'DELETE /api/users/me/push-token',
      'POST /api/auth/logout',
    ]);
    expect(api.calls[0]?.authorization).toBe(`Bearer ${SESSION.accessToken}`);
    expect(api.calls[1]?.body).toEqual({ refreshToken: SESSION.refreshToken });
    await expectNothingLeftOnTheDevice();
    expect(useAuthStore.getState().endReason).toBe('logout');
    // The address of the phone still serves the next person who signs in.
    expect(unregisterForNotificationsAsync).not.toHaveBeenCalled();
  });

  it('works after a long idle time: renews first, then closes the renewed session', async () => {
    const api = installFakeApi({
      'DELETE /api/users/me/push-token': (call) =>
        call.authorization === `Bearer ${RENEWED.accessToken}`
          ? empty(204)
          : json(401, { message: 'Unauthorized' }),
      'POST /api/auth/refresh': () => json(200, RENEWED),
      'POST /api/auth/logout': () => empty(204),
    });

    await logout();

    expect(api.callsTo('DELETE /api/users/me/push-token')).toHaveLength(2);
    expect(api.callsTo('POST /api/auth/logout').map((call) => call.body)).toEqual([
      { refreshToken: RENEWED.refreshToken },
    ]);
    await expectNothingLeftOnTheDevice();
  });

  it('empties the device even without network, and receives no more pushes', async () => {
    installFakeApi({
      'DELETE /api/users/me/push-token': networkDown,
      'POST /api/auth/logout': networkDown,
    });

    await logout();

    await expectNothingLeftOnTheDevice();
    expect(unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('closes the session on the server even when the phone cannot stop its pushes', async () => {
    jest.mocked(unregisterForNotificationsAsync).mockRejectedValueOnce(new Error('no Firebase'));
    const api = installFakeApi({
      'DELETE /api/users/me/push-token': networkDown,
      'POST /api/auth/logout': () => empty(204),
    });

    await logout();

    expect(api.callsTo('POST /api/auth/logout')).toHaveLength(1);
    await expectNothingLeftOnTheDevice();
  });

  it('does not keep the user waiting for a server that never answers', async () => {
    jest.useFakeTimers();
    const api = installFakeApi({
      'DELETE /api/users/me/push-token': silence,
      'POST /api/auth/logout': silence,
    });

    const done = logout();
    await jest.advanceTimersByTimeAsync(6_000);
    await done;

    expect(api.callsTo('POST /api/auth/logout')).toHaveLength(1);
    expect(unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
    await expectNothingLeftOnTheDevice();
  });

  it('has no push token to remove on the web build', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const api = installFakeApi({ 'POST /api/auth/logout': () => empty(204) });

    await logout();

    expect(api.calls.map(route)).toEqual(['POST /api/auth/logout']);
    expect(unregisterForNotificationsAsync).not.toHaveBeenCalled();
  });
});

describe('changing the password', () => {
  const INPUT = { currentPassword: 'provisoire', newPassword: 'un-mot-de-passe-long' };

  it('closes the session, because the API has revoked all of them', async () => {
    const api = installFakeApi({ 'POST /api/users/me/password': () => empty(204) });

    await changePassword(INPUT);

    expect(api.calls[0]?.body).toEqual(INPUT);
    expect(await getRefreshToken()).toBeNull();
    expect(useAuthStore.getState()).toMatchObject({ user: null, endReason: 'password-changed' });
  });

  it('keeps the session when the current password is wrong', async () => {
    installFakeApi({
      'POST /api/users/me/password': () =>
        json(401, { code: 'CURRENT_PASSWORD_INVALID', message: 'Incorrect' }),
    });

    await expect(changePassword(INPUT)).rejects.toMatchObject({ code: 'CURRENT_PASSWORD_INVALID' });
    expect(useAuthStore.getState().user?.id).toBe(TEACHER.id);
  });
});
