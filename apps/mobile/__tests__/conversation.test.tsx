/** A conversation, as a parent or a teacher lives it. Messages arrive oldest first from the API. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { act } from 'react';
import { ScrollView } from 'react-native';
import ConversationScreen from '@/app/(app)/messages/[id]';
import MessagesScreen from '@/app/(app)/messages/index';
import { WrittenText } from '@/components/ui/written-text';
import type { Message, MessagesResponse } from '@/lib/api/messaging';
import { endSession, openSession } from '@/lib/auth/session';
import { leaveScreen, returnToScreen, router, visit } from '@/lib/test-utils/expo-router-mock';
import {
  empty,
  installFakeApi,
  json,
  networkDown,
  type ApiCall,
  type FakeApi,
} from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const THREAD = 'GET /api/messaging/conversations/c1/messages';
const READ = 'POST /api/messaging/conversations/c1/read';
const SEND = 'POST /api/messaging/messages';
const CONVERSATIONS = 'GET /api/messaging/conversations';
const CONVERSATION = 'GET /api/messaging/conversations/c1';

const NOW = new Date('2026-03-12T14:00:00').getTime();
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

function message(id: string, senderId: string, body: string, minutesAgo: number): Message {
  const createdAt = new Date(NOW - minutesAgo * MINUTE).toISOString();
  return { id, conversationId: 'c1', senderId, body, createdAt };
}

const QUESTION = message('m1', PARENT.id, 'Bonjour, une question', 30);
const ANSWER = message('m2', TEACHER.id, 'Bonjour, je vous écoute', 20);
const REPLY = message('m3', TEACHER.id, 'Oui, à 15 h', 0);

const page = (items: Message[], hasMore = false) =>
  json(200, { items, hasMore } as MessagesResponse);

const withAmel = (active = true) => ({
  id: 'c1',
  createdAt: QUESTION.createdAt,
  updatedAt: ANSWER.createdAt,
  unreadCount: 1,
  participants: [
    { userId: PARENT.id, firstName: 'Sami', lastName: 'Gharbi', role: 'PARENT', active: true },
    { userId: TEACHER.id, firstName: 'Amel', lastName: 'Trabelsi', role: 'TEACHER', active },
  ],
});

let messages: Message[];

function installThread(
  routes: Record<string, (call: ApiCall, nth: number) => Response> = {},
): FakeApi {
  return installFakeApi({
    [THREAD]: () => page(messages),
    [READ]: () => empty(204),
    [CONVERSATION]: () => json(200, withAmel()),
    [CONVERSATIONS]: () => json(200, { items: [withAmel()], total: 1 }),
    ...routes,
  });
}

const openThread = () =>
  render(
    <WithQueries>
      <ConversationScreen />
    </WithQueries>,
  );

interface MessageList {
  onContentSizeChange: (width: number, height: number) => void;
  onScroll: (event: unknown) => void;
}

const listProps = (screen: Screen) =>
  screen.root.findByType(ScrollView).props as unknown as MessageList;

/** What the phone does once the messages are laid out; returns how the list was moved. */
function layOut(screen: Screen, height: number): { scrollTo: jest.Mock; scrollToEnd: jest.Mock } {
  const list = screen.root.findByType(ScrollView).instance as {
    scrollTo: jest.Mock;
    scrollToEnd: jest.Mock;
  };
  list.scrollTo.mockClear();
  list.scrollToEnd.mockClear();
  act(() => listProps(screen).onContentSizeChange(375, height));
  return list;
}

function scrollThread(screen: Screen, y: number, contentHeight: number): void {
  const nativeEvent = {
    contentOffset: { x: 0, y },
    contentSize: { width: 375, height: contentHeight },
    layoutMeasurement: { width: 375, height: 500 },
  };
  act(() => listProps(screen).onScroll({ nativeEvent }));
}

beforeEach(async () => {
  useFakeClock(NOW);
  messages = [QUESTION, ANSWER];
  await openSession(sessionOf(PARENT, 'current'));
  visit('/messages/c1', { id: 'c1' });
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe('reading a conversation', () => {
  it('shows the oldest message first and the newest last, next to the composer', async () => {
    installThread();

    const screen = await openThread();
    await screen.wait(0);

    // The one place for what people write: each paragraph runs in the direction of its language.
    const shown = screen.root.findAll(({ type }) => type === WrittenText);
    expect(shown.map(({ props }) => props.children)).toEqual([QUESTION.body, ANSWER.body]);
  });

  it('says who the conversation is with, even when it was opened from a notification', async () => {
    installThread();

    const screen = await openThread();
    await screen.wait(0);

    expect(screen.allByRole('header', 'Amel Trabelsi')).toHaveLength(1);
  });

  it('says on which day the messages were written', async () => {
    messages = [message('m0', TEACHER.id, 'Réunion jeudi', (3 * DAY) / MINUTE), QUESTION, ANSWER];
    installThread();

    const screen = await openThread();
    await screen.wait(0);

    const shown = screen.texts();
    expect(shown).toContain('9 mars 2026');
    expect(shown.filter((text) => text === "Aujourd'hui")).toHaveLength(1);
    expect(shown.indexOf("Aujourd'hui")).toBeGreaterThan(shown.indexOf('Réunion jeudi'));
    expect(shown.indexOf("Aujourd'hui")).toBeLessThan(shown.indexOf(QUESTION.body));
  });

  it('gives the day and the time of the school, wherever the phone is', async () => {
    // Half past midnight at the school, the evening before in universal time.
    messages = [{ ...ANSWER, createdAt: '2026-03-10T23:30:00.000Z' }];
    installThread();

    const screen = await openThread();
    await screen.wait(0);

    expect(screen.texts()).toContain('Hier');
    expect(screen.texts()).toContain('00:30');
  });

  it('opens on the newest message', async () => {
    installThread();
    const screen = await openThread();
    await screen.wait(0);

    expect(layOut(screen, 2000).scrollToEnd).toHaveBeenCalled();
  });

  it('gives access to the messages before the last fifty', async () => {
    const older = message('m0', PARENT.id, 'Le tout premier message', 90);
    const api = installThread({
      [THREAD]: (call) => (call.query.before === 'm1' ? page([older]) : page(messages, true)),
    });
    const screen = await openThread();
    await screen.wait(0);
    layOut(screen, 1000);
    scrollThread(screen, 0, 1000);

    await screen.press('Messages précédents');
    await screen.wait(0);

    expect(api.callsTo(THREAD).at(-1)?.query.before).toBe('m1');
    const shown = screen.texts();
    expect(shown.indexOf(older.body)).toBeGreaterThan(-1);
    expect(shown.indexOf(older.body)).toBeLessThan(shown.indexOf(QUESTION.body));
    expect(screen.allByRole('button', 'Messages précédents')).toHaveLength(0);
    // The person stays where they were reading, below what has just been added.
    const { scrollTo, scrollToEnd } = layOut(screen, 1300);
    expect(scrollTo).toHaveBeenCalledWith({ y: 300, animated: false });
    expect(scrollToEnd).not.toHaveBeenCalled();
  });
});

it('says that the previous messages did not come, and gives them on a second try', async () => {
  const older = message('m0', PARENT.id, 'Le tout premier message', 90);
  let isDown = true;
  installThread({
    [THREAD]: ({ query }) => {
      if (query.before !== 'm1') return page(messages, true);
      return isDown ? json(403, {}) : page([older]);
    },
  });
  const screen = await openThread();
  await screen.wait(0);

  await screen.press('Messages précédents');
  await screen.wait(0);
  expect(screen.shows('Impossible de charger les messages précédents.')).toBe(true);
  expect(screen.shows(ANSWER.body)).toBe(true);

  isDown = false;
  await screen.press('Messages précédents');
  await screen.wait(0);
  expect(screen.shows(older.body)).toBe(true);
  expect(screen.allByRole('alert')).toHaveLength(0);
});

describe('while a conversation is open', () => {
  it('shows an answer without any action, and marks it as read', async () => {
    const api = installThread();
    const screen = await openThread();
    await screen.wait(0);
    expect(api.callsTo(READ)).toHaveLength(1);

    messages = [QUESTION, ANSWER, REPLY];
    await screen.wait(MINUTE);

    expect(screen.shows(REPLY.body)).toBe(true);
    expect(api.callsTo(READ)).toHaveLength(2);
  });

  it('does not move someone who is reading older messages', async () => {
    installThread();
    const screen = await openThread();
    await screen.wait(0);
    layOut(screen, 2000);
    scrollThread(screen, 200, 2000);

    messages = [QUESTION, ANSWER, REPLY];
    await screen.wait(MINUTE);

    expect(layOut(screen, 2060).scrollToEnd).not.toHaveBeenCalled();
  });

  it('refreshes the unread counters of the list once the messages are read', async () => {
    const api = installThread();
    const openList = () =>
      render(
        <WithQueries>
          <MessagesScreen />
        </WithQueries>,
      );
    (await openList()).unmount();
    const screen = await openThread();
    await screen.wait(0);
    expect(api.callsTo(READ)).toHaveLength(1);

    await openList();

    // Asked for again, although it was read a moment ago.
    expect(api.callsTo(CONVERSATIONS)).toHaveLength(2);
  });

  it('stops asking the API when another screen is displayed, and catches up on return', async () => {
    const api = installThread();
    const screen = await openThread();
    await screen.wait(0);
    await screen.run(leaveScreen);
    const callsBefore = api.callsTo(THREAD).length;

    messages = [QUESTION, ANSWER, REPLY];
    await screen.wait(5 * MINUTE);
    expect(api.callsTo(THREAD)).toHaveLength(callsBefore);
    expect(api.callsTo(READ)).toHaveLength(1);

    await screen.run(returnToScreen);
    await screen.wait(0);
    expect(screen.shows(REPLY.body)).toBe(true);
  });

  it('keeps the messages on screen when a refresh fails', async () => {
    let isDown = false;
    installThread({
      [THREAD]: () => (isDown ? json(503, { message: 'Indisponible' }) : page(messages)),
    });
    const screen = await openThread();
    await screen.wait(0);

    isDown = true;
    await screen.wait(5 * MINUTE);

    expect(screen.shows(ANSWER.body)).toBe(true);
  });
});

describe('writing', () => {
  it('shows the message once sent, and empties the field', async () => {
    const api = installThread({
      [SEND]: (call) => {
        const sent = message('m9', PARENT.id, (call.body as { body: string }).body, 0);
        messages = [...messages, sent];
        return json(201, sent);
      },
    });
    const screen = await openThread();
    await screen.wait(0);
    layOut(screen, 2000);
    scrollThread(screen, 0, 2000);

    await screen.type('Écrire un message', '  Merci beaucoup ');
    await screen.press('Envoyer');
    await screen.wait(0);

    expect(api.callsTo(SEND)[0]?.body).toEqual({ conversationId: 'c1', body: 'Merci beaucoup' });
    expect(screen.shows('Merci beaucoup')).toBe(true);
    expect(screen.field('Écrire un message').props.value).toBe('');
    // Even from the top of the thread, the person sees what they have just written.
    expect(layOut(screen, 2060).scrollToEnd).toHaveBeenCalled();
  });

  it('keeps the text and gives the reason when it is refused', async () => {
    const why =
      "Cette personne n'est plus dans l'établissement : elle ne lirait pas votre message.";
    installThread({ [SEND]: () => json(400, { code: 'RECIPIENT_INACTIVE' }) });
    const screen = await openThread();
    await screen.wait(0);

    await screen.type('Écrire un message', 'Yassine est malade');
    await screen.press('Envoyer');
    await screen.wait(0);

    expect(screen.allByRole('alert', `Message non envoyé. ${why}`)).toHaveLength(1);
    expect(screen.field('Écrire un message').props.value).toBe('Yassine est malade');
  });

  it('waits while the person looks at something else, for them only', async () => {
    installThread();
    const before = await openThread();
    await before.wait(0);
    await before.type('Écrire un message', 'Yassine est malade');
    before.unmount();

    const after = await openThread();
    await after.wait(0);
    expect(after.field('Écrire un message').props.value).toBe('Yassine est malade');
    after.unmount();

    await openSession(sessionOf(TEACHER, 'other'));
    const forTheOther = await openThread();
    await forTheOther.wait(0);
    expect(forTheOther.field('Écrire un message').props.value).toBe('');
  });

  it('waits in its own conversation: another person is never shown it', async () => {
    installThread({
      'GET /api/messaging/conversations/c2': () => json(200, { ...withAmel(), id: 'c2' }),
      'GET /api/messaging/conversations/c2/messages': () => page([]),
      'POST /api/messaging/conversations/c2/read': () => empty(204),
    });
    const toAmel = await openThread();
    await toAmel.wait(0);
    await toAmel.type('Écrire un message', 'Yassine est malade');
    toAmel.unmount();

    visit('/messages/c2', { id: 'c2' });
    const toSomebodyElse = await openThread();
    await toSomebodyElse.wait(0);

    expect(toSomebodyElse.field('Écrire un message').props.value).toBe('');
  });

  describe('for somebody who left before the answer', () => {
    const SICK = 'Yassine est malade';
    let api: FakeApi;
    let arrive: (answer: Response) => void;

    beforeEach(async () => {
      api = installThread({
        [SEND]: (() => new Promise((resolve) => (arrive = resolve))) as unknown as () => Response,
      });
      const before = await openThread();
      await before.wait(0);
      await before.type('Écrire un message', SICK);
      await before.press('Envoyer');
      before.unmount();
    });

    it('is not offered again once sent', async () => {
      arrive(json(201, message('m9', PARENT.id, SICK, 0)));

      const after = await openThread();
      await after.wait(0);

      expect(after.field('Écrire un message').props.value).toBe('');
    });

    it('is still on its way: it does not leave twice', async () => {
      const after = await openThread();
      await after.wait(0);
      expect(after.byRole('button', 'Envoyer').props.accessibilityState).toMatchObject({
        busy: true,
        disabled: true,
      });

      arrive(json(201, message('m9', PARENT.id, SICK, 0)));
      await after.wait(0);

      expect(after.field('Écrire un message').props.value).toBe('');
      expect(api.callsTo(SEND)).toHaveLength(1);
    });

    it('is said not to have been sent when it was refused meanwhile', async () => {
      arrive(json(400, { code: 'RECIPIENT_INACTIVE' }));

      const after = await openThread();
      await after.wait(0);

      expect(after.shows('Message non envoyé.')).toBe(true);
      expect(after.field('Écrire un message').props.value).toBe(SICK);
    });
  });

  it('explains that nobody would read it when the other person has left', async () => {
    installThread({ [CONVERSATION]: () => json(200, withAmel(false)) });
    const screen = await openThread();
    await screen.wait(0);

    expect(screen.shows("Amel Trabelsi n'est plus dans l'établissement")).toBe(true);
    expect(screen.shows(ANSWER.body)).toBe(true);
    expect(screen.allByRole('button', 'Envoyer')).toHaveLength(0);

    await screen.press("Écrire à quelqu'un d'autre");
    expect(router.push).toHaveBeenCalledWith('/(app)/messages/new');
  });

  it('keeps the text and says so when it could not be sent', async () => {
    installThread({ [SEND]: networkDown as unknown as () => Response });
    const screen = await openThread();
    await screen.wait(0);

    await screen.type('Écrire un message', 'Merci beaucoup');
    await screen.press('Envoyer');
    await screen.wait(0);

    expect(screen.byRole('alert').props.children).toBeTruthy();
    expect(screen.shows('Message non envoyé')).toBe(true);
    expect(screen.field('Écrire un message').props.value).toBe('Merci beaucoup');
  });
});

it('offers to try again when the conversation cannot be loaded', async () => {
  let isDown = true;
  installThread({ [THREAD]: () => (isDown ? json(404, {}) : page(messages)) });
  const screen = await openThread();
  await screen.wait(0);

  isDown = false;
  await screen.press('Réessayer');
  await screen.wait(0);

  expect(screen.shows(ANSWER.body)).toBe(true);
});
