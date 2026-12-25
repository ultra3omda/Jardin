jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: 'project-1' } } } },
}));

import { Platform } from 'react-native';
import { useMessages } from '@/lib/api/messaging';
import { endSession, openSession } from '@/lib/auth/session';
import { usePushNotifications } from '@/lib/notifications/use-push-notifications';
import { moveAppTo } from '@/lib/test-utils/app-state';
import {
  PUSH_TOKEN,
  answerPermission,
  changePermissionInSettings,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  receivePush,
  requestPermissionsAsync,
  tapPush,
} from '@/lib/test-utils/expo-notifications-mock';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { empty, installFakeApi, json, networkDown, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const REGISTER = 'PUT /api/users/me/push-token';
const MESSAGES = 'GET /api/messaging/conversations/c1/messages';
const CONVERSATION = '/(app)/messages/c1';
const A_MESSAGE = { type: 'MESSAGE', conversationId: 'c1', screen: CONVERSATION };

function Phone() {
  usePushNotifications();
  return null;
}

const openApp = (): Promise<Screen> =>
  render(
    <WithQueries>
      <Phone />
    </WithQueries>,
  );

let api: FakeApi;
let register: () => Response | Promise<Response>;
let consoleError: jest.SpyInstance;

beforeEach(async () => {
  jest.clearAllMocks();
  answerPermission('granted');
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  register = () => empty(204);
  api = installFakeApi({
    [REGISTER]: () => register(),
    [MESSAGES]: () => json(200, { items: [], hasMore: false }),
  });
  await openSession(sessionOf(PARENT, 'current'));
  visit('/dashboard');
});

afterEach(async () => {
  jest.restoreAllMocks();
  await endSession(null);
});

describe('registering the phone', () => {
  it('tells the API where to send the alerts of this user', async () => {
    await openApp();

    expect(api.callsTo(REGISTER).map((call) => call.body)).toEqual([{ token: PUSH_TOKEN }]);
  });

  it('asks for the permission once, not at each renewal of the session', async () => {
    answerPermission('denied');
    const screen = await openApp();

    await screen.run(() => openSession(sessionOf(PARENT, 'renewed')));

    expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(api.callsTo(REGISTER)).toHaveLength(0);
  });

  it('registers the phone when alerts are allowed later, in the settings of the phone', async () => {
    answerPermission('denied');
    const screen = await openApp();
    await screen.run(() => moveAppTo('background'));
    changePermissionInSettings('granted');

    await screen.run(() => moveAppTo('active'));

    expect(api.callsTo(REGISTER)).toHaveLength(1);
    expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('tries again when the app comes back, if the API could not be reached', async () => {
    register = networkDown;
    const screen = await openApp();
    register = () => empty(204);
    await screen.run(() => moveAppTo('background'));

    await screen.run(() => moveAppTo('active'));
    await screen.run(() => moveAppTo('background'));
    await screen.run(() => moveAppTo('active'));

    expect(api.callsTo(REGISTER)).toHaveLength(2);
  });

  it('reports why a phone cannot receive alerts, instead of hiding it', async () => {
    getExpoPushTokenAsync.mockRejectedValueOnce(new Error('FirebaseApp is not initialized'));

    await openApp();

    expect(api.callsTo(REGISTER)).toHaveLength(0);
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('FirebaseApp is not initialized'),
    );
  });

  it('never asks a browser for a permission that would lead to nothing', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');

    await openApp();

    expect(getPermissionsAsync).not.toHaveBeenCalled();
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
    expect(api.calls).toHaveLength(0);
  });
});

describe('tapping an alert', () => {
  it('opens the conversation when the tap starts the app', async () => {
    tapPush(A_MESSAGE);

    await openApp();

    expect(router.navigate.mock.calls).toEqual([[CONVERSATION, { withAnchor: true }]]);
  });

  it('does not open it again the next time the user logs in', async () => {
    tapPush(A_MESSAGE);
    const screen = await openApp();
    screen.unmount();

    await openApp();

    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('opens the screen it is about when the app is already running', async () => {
    const screen = await openApp();

    await screen.run(() => tapPush({ type: 'INVOICE', screen: '/(app)/parent/payments' }));

    expect(router.navigate.mock.calls).toEqual([['/(app)/parent/payments', { withAnchor: false }]]);
  });

  it('opens the list of notifications when there is no screen for it', async () => {
    const screen = await openApp();

    await screen.run(() => tapPush({ type: 'SYSTEM' }));
    await screen.run(() => tapPush({ type: 'BUS', screen: '/(app)/parent/a-later-screen' }));

    expect(router.navigate.mock.calls.map(([route]) => route)).toEqual([
      '/(app)/notifications',
      '/(app)/notifications',
    ]);
  });
});

it('shows a message at once in the conversation it belongs to', async () => {
  function Conversation() {
    useMessages('c1', true);
    return null;
  }
  const screen = await render(
    <WithQueries>
      <>
        <Phone />
        <Conversation />
      </>
    </WithQueries>,
  );
  expect(api.callsTo(MESSAGES)).toHaveLength(1);

  await screen.run(() => receivePush(A_MESSAGE));

  expect(api.callsTo(MESSAGES)).toHaveLength(2);
});
