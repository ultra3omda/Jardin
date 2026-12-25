/**
 * Profile screen. Screen tests live here and not under app/, where every file
 * is a route.
 */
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
import { getRefreshToken } from '@/lib/auth/secure-storage';
import { endSession, openSession } from '@/lib/auth/session';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { empty, installFakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const SESSION = sessionOf(PARENT, 'current');
let screen: Screen;

beforeEach(async () => {
  await openSession(SESSION);
  visit('/profile');
  screen = await render(
    <WithQueries>
      <SessionGate allow="ready">
        <ProfileScreen />
      </SessionGate>
    </WithQueries>,
  );
});

afterEach(() => endSession(null));

describe('logging out from the profile', () => {
  it('silences the phone, closes the server session and returns to the login', async () => {
    const api = installFakeApi({
      'DELETE /api/users/me/push-token': () => empty(204),
      'POST /api/auth/logout': () => empty(204),
    });

    await screen.press('Se déconnecter');
    expect(api.calls).toHaveLength(0);
    await screen.pressInDialog('Se déconnecter');

    expect(api.callsTo('DELETE /api/users/me/push-token')).toHaveLength(1);
    expect(api.callsTo('POST /api/auth/logout')[0]?.body).toEqual({
      refreshToken: SESSION.refreshToken,
    });
    expect(await getRefreshToken()).toBeNull();
    expect(router.replace).toHaveBeenLastCalledWith('/(auth)/login');
  });
});
