/** Who listens to the app goes from title to title: each tab starts with its own. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import ClassesScreen from '@/app/(app)/classes/index';
import SchoolLifeScreen from '@/app/(app)/life';
import MessagesScreen from '@/app/(app)/messages/index';
import PedagogyScreen from '@/app/(app)/pedagogy/index';
import ProfileScreen from '@/app/(app)/profile';
import StudentsScreen from '@/app/(app)/students/index';
import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

beforeEach(async () => {
  installFakeApi({});
  await openSession(sessionOf(TEACHER, 'current'));
});
afterEach(() => endSession(null));

it.each([
  ['Élèves', StudentsScreen],
  ['Mes classes', ClassesScreen],
  ['Pédagogie', PedagogyScreen],
  ['Vie scolaire', SchoolLifeScreen],
  ['Messages', MessagesScreen],
  ['Amel Trabelsi', ProfileScreen],
])('« %s » is a title', async (title, Page) => {
  const screen = await render(
    <WithQueries>
      <Page />
    </WithQueries>,
  );

  expect(screen.allByRole('header')[0]?.children.join('')).toBe(title);
  await screen.unmount();
});
