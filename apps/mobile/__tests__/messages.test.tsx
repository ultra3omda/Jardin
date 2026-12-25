/** The list of conversations: a tab, so it stays mounted while other screens are displayed. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { RefreshControl } from 'react-native';
import MessagesScreen from '@/app/(app)/messages/index';
import { endSession, openSession } from '@/lib/auth/session';
import { leaveScreen, returnToScreen, router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const LIST = 'GET /api/messaging/conversations';
const MINUTE = 60_000;

const conversation = (body: string, unreadCount: number, active = true) => ({
  id: 'c1',
  createdAt: '2026-03-12T08:00:00.000Z',
  updatedAt: '2026-03-12T23:30:00.000Z',
  unreadCount,
  lastMessage: { id: 'm1', body, senderId: TEACHER.id, createdAt: '2026-03-12T23:30:00.000Z' },
  participants: [
    { userId: PARENT.id, firstName: 'Sami', lastName: 'Gharbi', role: 'PARENT', active: true },
    { userId: TEACHER.id, firstName: 'Amel', lastName: 'Trabelsi', role: 'TEACHER', active },
  ],
});

let answer: () => Response;
let api: FakeApi;

const openList = () =>
  render(
    <WithQueries>
      <MessagesScreen />
    </WithQueries>,
  );

function laterOn(screen: Screen, ms: number): Promise<void> {
  const now = Date.now() + ms;
  jest.spyOn(Date, 'now').mockReturnValue(now);
  return screen.settle();
}

beforeEach(async () => {
  answer = () => json(200, { items: [conversation('Bonjour', 0)] });
  api = installFakeApi({ [LIST]: () => answer() });
  await openSession(sessionOf(PARENT, 'current'));
  visit('/messages');
});

afterEach(async () => {
  jest.restoreAllMocks();
  await endSession(null);
});

it('opens a conversation, named after the other person', async () => {
  const screen = await openList();

  await screen.press('Conversation avec Amel Trabelsi');

  expect(router.push).toHaveBeenCalledWith({
    pathname: '/(app)/messages/[id]',
    params: { id: 'c1', name: 'Amel Trabelsi' },
  });
});

it('gives the day of the last message at the school, wherever the phone is', async () => {
  // Half past midnight at the school, the evening before in universal time.
  const screen = await openList();

  expect(screen.texts()).toContain('13/03');
});

it('says who has left the school', async () => {
  answer = () => json(200, { items: [conversation('Bonjour', 0, false)] });

  const screen = await openList();

  expect(screen.shows("N'est plus dans l'établissement")).toBe(true);
});

it('gives access to the announcements of the school', async () => {
  const screen = await openList();

  await screen.press("Annonces de l'établissement");

  expect(router.push).toHaveBeenCalledWith('/(app)/messages/announcements');
});

it('shows what has happened since, when the person comes back to the tab', async () => {
  const screen = await openList();
  await screen.run(leaveScreen);
  answer = () => json(200, { items: [conversation('Sortie annulée', 2)] });

  await laterOn(screen, MINUTE);
  expect(api.callsTo(LIST)).toHaveLength(1);
  await screen.run(returnToScreen);

  expect(screen.shows('Sortie annulée')).toBe(true);
  expect(
    screen.allByRole('button', 'Conversation avec Amel Trabelsi, 2 messages non lus'),
  ).toHaveLength(1);
});

it('reloads the list when it is pulled down', async () => {
  const screen = await openList();
  answer = () => json(200, { items: [conversation('Sortie annulée', 1)] });

  const { onRefresh } = screen.root.findByType(RefreshControl).props as { onRefresh: () => void };
  await screen.run(onRefresh);

  expect(screen.shows('Sortie annulée')).toBe(true);
  expect(screen.root.findByType(RefreshControl).props.refreshing).toBe(false);
});

it('keeps the list on screen when it cannot be refreshed', async () => {
  const screen = await openList();
  answer = () => json(404, {});

  const { onRefresh } = screen.root.findByType(RefreshControl).props as { onRefresh: () => void };
  await screen.run(onRefresh);

  expect(screen.shows('Bonjour')).toBe(true);
});
