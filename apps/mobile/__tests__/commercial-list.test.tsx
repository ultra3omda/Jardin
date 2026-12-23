import { router } from 'expo-router';
import { cloneElement, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CommercialOrgsScreen from '@/app/(app)/commercial/index';
import { fakeSchoolApi, signIn } from './support/fake-school-api';
import { close, open, RENDER_TIMEOUT_MS, touch } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

// Navigation needs a running app. As on a phone, a link gives its press to the element it
// holds: nothing happens when that element does not answer to touches.
jest.mock('expo-router', () => {
  const push = jest.fn();
  return {
    Link: ({ href, children }: { href: unknown; children: MockPressable }) =>
      mockWithPress(children, () => push(href)),
    router: { push },
  };
});

type MockPressable = ReactElement<{ onPress?: () => void }>;
const mockWithPress = (child: MockPressable, onPress: () => void) =>
  cloneElement(child, { onPress });

const PHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};

afterEach(close);

it('opens the school that is touched', async () => {
  signIn('COMMERCIAL');
  fakeSchoolApi({
    'GET /api/commercial/organizations': () => [
      {
        id: 'jasmins',
        name: 'Les Jasmins',
        slug: 'jasmins',
        status: 'ACTIVE',
        inviteStatus: 'consumed',
        contractsCount: 1,
      },
    ],
  });
  await open(
    <SafeAreaProvider initialMetrics={PHONE}>
      <CommercialOrgsScreen />
    </SafeAreaProvider>,
  );

  await touch('Les Jasmins, Active');

  expect(router.push).toHaveBeenCalledWith({
    pathname: '/(app)/commercial/[id]',
    params: { id: 'jasmins' },
  });
});
