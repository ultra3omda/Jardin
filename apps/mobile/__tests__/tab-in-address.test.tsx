/** The part of a screen that is shown is kept in its address: a reload shows the same one. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ManageCanteenScreen from '@/app/(app)/manage/canteen';
import { endSession } from '@/lib/auth/session';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { useFakeClock } from '@/lib/test-utils/render';
import { NOW, fakeCanteen, mealOf, openAs } from './support/fake-canteen';

jest.setTimeout(60_000);

beforeEach(() => useFakeClock(NOW));
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('opens on the first part when the address names none, or one that does not exist', async () => {
  fakeCanteen({ meals: [mealOf('Ali Zouari')] });

  visit('/manage/canteen');
  const plain = await openAs('STAFF', <ManageCanteenScreen />);
  expect(plain.texts()).toContain('Ali Zouari');
  plain.unmount();

  visit('/manage/canteen', { tab: 'nowhere' });
  const lost = await openAs('STAFF', <ManageCanteenScreen />);
  expect(lost.texts()).toContain('Ali Zouari');
});

it('opens on the part its address names, as after a reload', async () => {
  fakeCanteen({ meals: [mealOf('Ali Zouari')] });
  visit('/manage/canteen', { tab: 'menus' });

  const screen = await openAs('STAFF', <ManageCanteenScreen />);

  expect(screen.texts()).not.toContain('Ali Zouari');
  expect(screen.allByRole('button', 'Nouveau menu')).toHaveLength(1);
});

it('writes the chosen part in the address, and shows it', async () => {
  fakeCanteen({ meals: [mealOf('Ali Zouari')] });
  visit('/manage/canteen');
  const screen = await openAs('STAFF', <ManageCanteenScreen />);

  await screen.press('Menus', 'tab');

  expect(router.setParams).toHaveBeenCalledWith({ tab: 'menus' });
  expect(screen.texts()).not.toContain('Ali Zouari');
  expect(screen.allByRole('button', 'Nouveau menu')).toHaveLength(1);
});
