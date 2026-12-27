/** A screen of the tabs opened by somebody who has no tab for it stands below the bar that leads back. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

import { Text } from 'react-native';

import { BelowTheBar } from '@/components/ui/below-the-bar';
import { endSession, openSession } from '@/lib/auth/session';
import type { UserRole } from '@/lib/auth/types';
import { PhoneEdges, useTopEdge } from '@/lib/phone-edges';
import { render } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const PHONE = { top: 47, right: 0, bottom: 34, left: 0 };

/** A screen that keeps clear of the top of the phone by itself, as the screens of the tabs do. */
function Screen() {
  return <Text>{`top ${useTopEdge()}`}</Text>;
}

async function topOf(role: UserRole, section: string): Promise<string[]> {
  await openSession(sessionOf({ ...TEACHER, role }, 'edges'));
  const screen = await render(
    <PhoneEdges.Provider value={PHONE}>
      <BelowTheBar section={section}>
        <Screen />
      </BelowTheBar>
    </PhoneEdges.Provider>,
  );
  return screen.texts();
}

afterEach(() => endSession(null));

it.each([
  ['SCHOOL_ADMIN', 'students'],
  ['TEACHER', 'classes'],
  ['TEACHER', 'manage'],
  ['PARENT', 'profile'],
] as const)('leaves the top of the phone to %s on their tab: %s', async (role, section) => {
  expect(await topOf(role, section)).toEqual(['top 47']);
});

it.each([
  ['STAFF', 'students'],
  ['STAFF', 'manage'],
  ['TEACHER', 'profile'],
  ['TEACHER', 'notifications'],
  ['SCHOOL_ADMIN', 'classes'],
  ['PARENT', 'students'],
  ['PARENT', 'parent/schedule'],
] as const)('tells %s that nothing is above « %s », under its bar', async (role, section) => {
  expect(await topOf(role, section)).toEqual(['top 0']);
});

it('is nothing where no phone says where its edges are', async () => {
  await openSession(sessionOf({ ...TEACHER, role: 'STAFF' }, 'edges'));

  const screen = await render(
    <BelowTheBar section="students">
      <Screen />
    </BelowTheBar>,
  );

  expect(screen.texts()).toEqual(['top 0']);
});
