/** A phone signed out without network goes on receiving the pushes, until it could give up its address. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
}));

import { unregisterForNotificationsAsync } from 'expo-notifications';
import { View } from 'react-native';

import { moveAppTo } from '@/lib/test-utils/app-state';
import { resetSecureStore } from '@/lib/test-utils/memory-secure-store';
import { render } from '@/lib/test-utils/render';
import { giveUpPushes } from '../push';
import { usePushesLeft } from '../use-pushes-left';

const giveUp = jest.mocked(unregisterForNotificationsAsync);

function SignInPage() {
  usePushesLeft();
  return <View />;
}

beforeEach(() => {
  resetSecureStore();
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

it('tries again on the sign-in page, each time the app comes back, until it works', async () => {
  giveUp.mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'));
  await expect(giveUpPushes()).rejects.toThrow('offline');

  const screen = await render(<SignInPage />);
  expect(giveUp).toHaveBeenCalledTimes(2);

  await screen.run(() => moveAppTo('active'));
  expect(giveUp).toHaveBeenCalledTimes(3);

  await screen.run(() => moveAppTo('active'));
  expect(giveUp).toHaveBeenCalledTimes(3);
});

it('leaves alone a phone that was signed out with the network', async () => {
  await render(<SignInPage />);

  expect(giveUp).not.toHaveBeenCalled();
});
