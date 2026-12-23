/** A conversation, as a parent or a teacher lives it. Messages arrive oldest first from the API. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { act } from 'react';
import { ScrollView } from 'react-native';
import ConversationScreen from '@/app/(app)/messages/[id]';
import type { Message, MessagesResponse } from '@/lib/api/messaging';
import { endSession, openSession } from '@/lib/auth/session';
import { leaveScreen, returnToScreen, visit } from '@/lib/test-utils/expo-router-mock';
import {
  empty,
  installFakeApi,
  json,
  networkDown,
  type ApiCall,
  type FakeApi,
} from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const THREAD = 'GET /api/messaging/conversations/c1/messages';
const READ = 'POST /api/messaging/conversations/c1/read';
const SEND = 'POST /api/messaging/messages';
const CONVERSATIONS = 'GET /api/messaging/conversations';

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

const LIST = {
  items: [
    {
      id: 'c1',
      createdAt: QUESTION.createdAt,
      updatedAt: ANSWER.createdAt,
      unreadCount: 1,
      participants: [
        { userId: PARENT.id, firstName: 'Sami', lastName: 'Gharbi', email: 's@ecole.test' },
        { userId: TEACHER.id, firstName: 'Amel', lastName: 'Trabelsi', email: 'a@ecole.test' },
      ],
    },
  ],
};

let messages: Message[];

function installThread(
  routes: Record<string, (call: ApiCall, nth: number) => Response> = {},
): FakeApi {
  return installFakeApi({
    [THREAD]: () => page(messages),
    [READ]: () => empty(204),
    [CONVERSATIONS]: () => json(200, LIST),
    ...routes,
  });
}

const openThread = () =>
  render(
    <WithQueries>
      <ConversationScreen />
    </WithQueries>,
  );

const wait = (screen: Screen, ms: number) =>
  screen.run(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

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
  jest.useFakeTimers({ now: NOW, doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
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
    await wait(screen, 0);

    const shown = screen.texts();
    expect(shown.indexOf(QUESTION.body)).toBeGreaterThan(-1);
    expect(shown.indexOf(ANSWER.body)).toBeGreaterThan(shown.indexOf(QUESTION.body));
  });

  it('says who the conversation is with, even when it was opened from a notification', async () => {
    installThread();

    const screen = await openThread();
    await wait(screen, 0);

    expect(screen.allByRole('header', 'Amel Trabelsi')).toHaveLength(1);
  });

  it('says on which day the messages were written', async () => {
    messages = [message('m0', TEACHER.id, 'Réunion jeudi', (3 * DAY) / MINUTE), QUESTION, ANSWER];
    installThread();

    const screen = await openThread();
    await wait(screen, 0);

    const shown = screen.texts();
    expect(shown).toContain('9 mars 2026');
    expect(shown.filter((text) => text === "Aujourd'hui")).toHaveLength(1);
    expect(shown.indexOf("Aujourd'hui")).toBeGreaterThan(shown.indexOf('Réunion jeudi'));
    expect(shown.indexOf("Aujourd'hui")).toBeLessThan(shown.indexOf(QUESTION.body));
  });

  it('opens on the newest message', async () => {
    installThread();
    const screen = await openThread();
    await wait(screen, 0);

    expect(layOut(screen, 2000).scrollToEnd).toHaveBeenCalled();
  });

  it('gives access to the messages before the last fifty', async () => {
    const older = message('m0', PARENT.id, 'Le tout premier message', 90);
    const api = installThread({
      [THREAD]: (call) => (call.query.before === 'm1' ? page([older]) : page(messages, true)),
    });
    const screen = await openThread();
    await wait(screen, 0);
    layOut(screen, 1000);
    scrollThread(screen, 0, 1000);

    await screen.press('Voir les messages précédents');
    await wait(screen, 0);

    expect(api.callsTo(THREAD).at(-1)?.query.before).toBe('m1');
    const shown = screen.texts();
    expect(shown.indexOf(older.body)).toBeGreaterThan(-1);
    expect(shown.indexOf(older.body)).toBeLessThan(shown.indexOf(QUESTION.body));
    expect(screen.allByRole('button', 'Voir les messages précédents')).toHaveLength(0);
    // The person stays where they were reading, below what has just been added.
    const { scrollTo, scrollToEnd } = layOut(screen, 1300);
    expect(scrollTo).toHaveBeenCalledWith({ y: 300, animated: false });
    expect(scrollToEnd).not.toHaveBeenCalled();
  });
});

describe('while a conversation is open', () => {
  it('shows an answer without any action, and marks it as read', async () => {
    const api = installThread();
    const screen = await openThread();
    await wait(screen, 0);
    expect(api.callsTo(READ)).toHaveLength(1);

    messages = [QUESTION, ANSWER, REPLY];
    await wait(screen, MINUTE);

    expect(screen.shows(REPLY.body)).toBe(true);
    expect(api.callsTo(READ)).toHaveLength(2);
  });

  it('does not move someone who is reading older messages', async () => {
    installThread();
    const screen = await openThread();
    await wait(screen, 0);
    layOut(screen, 2000);
    scrollThread(screen, 200, 2000);

    messages = [QUESTION, ANSWER, REPLY];
    await wait(screen, MINUTE);

    expect(layOut(screen, 2060).scrollToEnd).not.toHaveBeenCalled();
  });

  it('refreshes the unread counters of the list once the messages are read', async () => {
    const api = installThread();
    const screen = await openThread();

    await wait(screen, 0);

    const routes = api.calls.map((call) => `${call.method} ${call.path}`);
    expect(routes.lastIndexOf(CONVERSATIONS)).toBeGreaterThan(routes.indexOf(READ));
  });

  it('stops asking the API when another screen is displayed, and catches up on return', async () => {
    const api = installThread();
    const screen = await openThread();
    await wait(screen, 0);
    await screen.run(leaveScreen);
    const callsBefore = api.callsTo(THREAD).length;

    messages = [QUESTION, ANSWER, REPLY];
    await wait(screen, 5 * MINUTE);
    expect(api.callsTo(THREAD)).toHaveLength(callsBefore);
    expect(api.callsTo(READ)).toHaveLength(1);

    await screen.run(returnToScreen);
    await wait(screen, 0);
    expect(screen.shows(REPLY.body)).toBe(true);
  });

  it('keeps the messages on screen when a refresh fails', async () => {
    let isDown = false;
    installThread({
      [THREAD]: () => (isDown ? json(503, { message: 'Indisponible' }) : page(messages)),
    });
    const screen = await openThread();
    await wait(screen, 0);

    isDown = true;
    await wait(screen, 5 * MINUTE);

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
    await wait(screen, 0);
    layOut(screen, 2000);
    scrollThread(screen, 0, 2000);

    await screen.type('Votre message', '  Merci beaucoup ');
    await screen.press('Envoyer');
    await wait(screen, 0);

    expect(api.callsTo(SEND)[0]?.body).toEqual({ conversationId: 'c1', body: 'Merci beaucoup' });
    expect(screen.shows('Merci beaucoup')).toBe(true);
    expect(screen.field('Votre message').props.value).toBe('');
    // Even from the top of the thread, the person sees what they have just written.
    expect(layOut(screen, 2060).scrollToEnd).toHaveBeenCalled();
  });

  it('keeps the text and says so when it could not be sent', async () => {
    installThread({ [SEND]: networkDown as unknown as () => Response });
    const screen = await openThread();
    await wait(screen, 0);

    await screen.type('Votre message', 'Merci beaucoup');
    await screen.press('Envoyer');
    await wait(screen, 0);

    expect(screen.byRole('alert').props.children).toBeTruthy();
    expect(screen.shows('Message non envoyé')).toBe(true);
    expect(screen.field('Votre message').props.value).toBe('Merci beaucoup');
  });
});

it('offers to try again when the conversation cannot be loaded', async () => {
  let isDown = true;
  installThread({ [THREAD]: () => (isDown ? json(404, {}) : page(messages)) });
  const screen = await openThread();
  await wait(screen, 0);

  isDown = false;
  await screen.press('Réessayer');
  await wait(screen, 0);

  expect(screen.shows(ANSWER.body)).toBe(true);
});
