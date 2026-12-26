/** Choosing whom to write to: the school says who may be, and looks for them. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import NewConversationScreen from '@/app/(app)/messages/new';
import { endSession, openSession } from '@/lib/auth/session';
import { navigation } from '@/lib/test-utils/exits';
import { router } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const CONTACTS = 'GET /api/messaging/contacts';
const OPEN = 'POST /api/messaging/conversations';
const SEARCH_PAUSE = 500;

const contact = (id: string, firstName: string, role: string, about: string[] = []) => ({
  id,
  userId: id,
  firstName,
  lastName: 'Ben Ali',
  role,
  about,
});
const SALMA = contact('salma', 'Salma', 'SCHOOL_ADMIN');
const NADIA = contact('nadia', 'Nadia', 'PARENT', ['Lina Ben Ali', 'Élyes Ben Ali']);
const AMINE = contact('amine', 'Amine', 'TEACHER', ['CP-A']);
const pageOf = (items: unknown[]) => json(200, { items, total: items.length });

const openScreen = () =>
  render(
    <WithQueries>
      <NewConversationScreen />
    </WithQueries>,
  );

beforeEach(async () => {
  useFakeClock();
  router.replace.mockClear();
  await openSession(sessionOf(TEACHER, 'current'));
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('says who each person is', async () => {
  installFakeApi({ [CONTACTS]: () => pageOf([SALMA, AMINE, NADIA]) });

  const screen = await openScreen();

  expect(screen.allByRole('button').map((row) => row.props.accessibilityLabel)).toEqual([
    'Écrire à Salma Ben Ali, Direction',
    'Écrire à Amine Ben Ali, Enseignant, CP-A',
    'Écrire à Nadia Ben Ali, Parent de Lina Ben Ali, Élyes Ben Ali',
  ]);
});

it('finds a parent by the name of the child, and opens the conversation', async () => {
  const api = installFakeApi({
    [CONTACTS]: ({ query }) => pageOf(query.search === 'lina' ? [NADIA] : [SALMA, NADIA]),
    [OPEN]: () => json(201, { id: 'c9', participants: [], unreadCount: 0 }),
  });
  const screen = await openScreen();

  await screen.type('Rechercher une personne ou un enfant', 'lina');
  await screen.wait(SEARCH_PAUSE);
  expect(screen.shows('Salma Ben Ali')).toBe(false);
  await screen.press('Écrire à Nadia Ben Ali, Parent de Lina Ben Ali, Élyes Ben Ali');

  expect(api.callsTo(OPEN)[0]?.body).toEqual({ recipientUserId: 'nadia' });
  expect(router.replace).toHaveBeenCalledWith({
    pathname: '/(app)/messages/[id]',
    params: { id: 'c9', name: 'Nadia Ben Ali' },
  });
});

describe('somebody who does not wait for the answer', () => {
  let arrive: (answer: Response) => void;
  const answer = () => json(201, { id: 'c9', participants: [], unreadCount: 0 });

  async function choose() {
    installFakeApi({
      [CONTACTS]: () => pageOf([NADIA]),
      [OPEN]: () => new Promise<Response>((resolve) => (arrive = resolve)),
    });
    const screen = await openScreen();
    await screen.press('Écrire à Nadia Ben Ali, Parent de Lina Ben Ali, Élyes Ben Ali');
    return screen;
  }

  it('is told by a screen reader that the conversation is on its way, then that it came', async () => {
    const row = 'Écrire à Nadia Ben Ali, Parent de Lina Ben Ali, Élyes Ben Ali';
    const screen = await choose();
    expect(screen.byRole('button', row).props.accessibilityState).toMatchObject({ busy: true });

    arrive(answer());
    await screen.settle();

    expect(screen.byRole('button', row).props.accessibilityState).toMatchObject({ busy: false });
  });

  it('stays on the page they went back to', async () => {
    const screen = await choose();
    screen.unmount();
    arrive(answer());
    await screen.settle();

    expect(router.replace).not.toHaveBeenCalled();
  });

  it('stays in the other tab they opened', async () => {
    const screen = await choose();
    jest.mocked(navigation.isFocused).mockReturnValueOnce(false);
    arrive(answer());
    await screen.settle();

    expect(router.replace).not.toHaveBeenCalled();
  });
});

it('says why somebody cannot be written to', async () => {
  const message = 'Vous ne pouvez pas écrire à cette personne.';
  installFakeApi({
    [CONTACTS]: () => pageOf([SALMA]),
    [OPEN]: () => json(404, { code: 'RECIPIENT_NOT_FOUND', message }),
  });
  const screen = await openScreen();

  await screen.press('Écrire à Salma Ben Ali, Direction');

  expect(screen.allByRole('alert', message)).toHaveLength(1);
  expect(router.replace).not.toHaveBeenCalled();
});

it('offers to try again when the people cannot be loaded', async () => {
  let isDown = true;
  installFakeApi({ [CONTACTS]: () => (isDown ? json(404, {}) : pageOf([SALMA])) });
  const screen = await openScreen();
  expect(screen.shows('Impossible de charger les personnes.')).toBe(true);

  isDown = false;
  await screen.press('Réessayer');

  expect(screen.shows('Salma Ben Ali')).toBe(true);
});
