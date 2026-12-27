/**
 * The top of a section: its title, written in the page for those whose tab it is, and the bar that
 * leads back for those who came from « Plus », their tools or a shortcut.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import ClassesScreen from '@/app/(app)/classes/index';
import SchoolLifeScreen from '@/app/(app)/life';
import MessagesScreen from '@/app/(app)/messages/index';
import PedagogyScreen from '@/app/(app)/pedagogy/index';
import ProfileScreen from '@/app/(app)/profile';
import StudentsScreen from '@/app/(app)/students/index';
import { endSession, openSession } from '@/lib/auth/session';
import type { UserRole } from '@/lib/auth/types';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

async function openAs(role: UserRole, Page: () => ReactElement | null) {
  await openSession(sessionOf({ ...TEACHER, role }, 'current'));
  return render(
    <WithQueries>
      <Page />
    </WithQueries>,
  );
}

beforeEach(() => {
  installFakeApi({});
  visit('/');
});
afterEach(() => endSession(null));

// Who listens to the app goes from title to title.
it.each([
  ['Élèves', StudentsScreen],
  ['Mes classes', ClassesScreen],
  ['Pédagogie', PedagogyScreen],
  // As its tab is called, in every school.
  ['Journal', SchoolLifeScreen],
  ['Messages', MessagesScreen],
  ['Amel Trabelsi', ProfileScreen],
])('« %s » is a title', async (title, Page) => {
  const screen = await openAs('TEACHER', Page);

  expect(screen.allByRole('header')[0]?.children.join('')).toBe(title);
  await screen.unmount();
});

describe('The way back', () => {
  it.each([
    ['STAFF', 'the pupils', StudentsScreen],
    ['STAFF', 'the roll call', ClassesScreen],
    ['TEACHER', 'the pupils', StudentsScreen],
    ['TEACHER', 'the marks', PedagogyScreen],
    ['PARENT', 'the marks', PedagogyScreen],
    ['PARENT', 'their children', StudentsScreen],
    ['SCHOOL_ADMIN', 'the journal', SchoolLifeScreen],
    ['SCHOOL_ADMIN', 'the roll call', ClassesScreen],
    ['SCHOOL_ADMIN', 'the marks', PedagogyScreen],
  ] as const)('brings %s back to the tools from %s', async (role, _what, Page) => {
    const screen = await openAs(role, Page);

    await screen.press('Retour');

    expect(router.back).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });

  it.each([
    ['SCHOOL_ADMIN', 'the pupils', StudentsScreen],
    ['TEACHER', 'their classes', ClassesScreen],
    ['TEACHER', 'the journal', SchoolLifeScreen],
    ['PARENT', 'the journal', SchoolLifeScreen],
    ['STAFF', 'the messages', MessagesScreen],
  ] as const)('is not shown to %s on the tab of %s', async (role, _what, Page) => {
    const screen = await openAs(role, Page);

    expect(screen.allByRole('button', 'Retour')).toEqual([]);
    await screen.unmount();
  });
});
