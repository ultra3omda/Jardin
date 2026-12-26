import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow } from '@/lib/test-utils/without-words';

import ConversationPage from '../[id]/page';
import MessagesLayout from '../layout';
import MessagesPage from '../page';

vi.mock('@/lib/messaging/live-messages', () => ({ listenToMessages: () => () => undefined }));

const ME = 'user-TEACHER';
const NADIA = { userId: 'nadia', firstName: 'نادية', lastName: 'بن علي', role: 'PARENT' };
const PEOPLE = [
  { ...NADIA, about: ['لينا بن علي', 'إلياس بن علي'] },
  { ...NADIA, userId: 'sami', role: 'TEACHER', about: ['الأولى أ'] },
  { ...NADIA, userId: 'leila', role: 'SCHOOL_ADMIN', about: [] },
  { ...NADIA, userId: 'rim', role: 'STAFF', about: [] },
];
const message = (id: string, senderId: string) => ({
  id,
  conversationId: 'c1',
  senderId,
  body: 'صباح الخير',
  createdAt: '2026-10-20T08:00:00.000Z',
});
const conversation = (id: string, rest: Record<string, unknown> = {}, other = {}) => ({
  id,
  createdAt: '2026-10-20T08:00:00.000Z',
  updatedAt: '2026-10-20T08:00:00.000Z',
  participants: [
    { userId: ME, firstName: 'سامي', lastName: 'الغربي', role: 'TEACHER', active: true },
    { ...NADIA, active: true, ...other },
  ],
  unreadCount: 0,
  ...rest,
});

const ROUTES = {
  '/api/messaging/conversations': (_url: URL, init?: RequestInit) =>
    init?.method === 'POST'
      ? refuse(404, { code: 'RECIPIENT_NOT_FOUND' })
      : {
          items: [
            conversation('c1', { unreadCount: 3, lastMessage: message('m1', 'nadia') }),
            conversation('c2', { unreadCount: 1, lastMessage: message('m2', ME) }),
            conversation('c3', {}, { active: false }),
          ],
          total: 60,
        },
  '/api/messaging/contacts': ({ searchParams }: URL) =>
    searchParams.get('search') ? { items: [], total: 0 } : { items: PEOPLE, total: 4 },
  '/api/messaging/conversations/c1': () => conversation('c1'),
  '/api/messaging/conversations/c1/messages': ({ searchParams }: URL) =>
    searchParams.get('before')
      ? refuse(503)
      : { items: [message('m1', 'nadia'), message('m2', ME)], hasMore: true },
  '/api/messaging/conversations/c1/read': () => null,
  '/api/messaging/messages': () => refuse(503),
};

/** The page as it is served: inside the frame that draws the list beside it. */
const Messages = () => (
  <MessagesLayout>
    <MessagesPage />
  </MessagesLayout>
);

const list = { role: 'TEACHER', page: () => <Messages />, routes: ROUTES } as const;
const thread = {
  ...list,
  page: () => <ConversationPage params={{ id: 'c1' }} />,
} as const;

/** Opens the list of people from the window of a new message. */
async function openPeople(user: UserEvent) {
  const dialog = await openWindow(user, 0);
  await user.click(dialog.getByRole('combobox'));
  await screen.findAllByRole('option');
  return dialog;
}

readsInArabic('The conversations, one about to be started', { ...list, open: openPeople });

readsInArabic('A conversation with nobody', {
  ...list,
  open: async (user) => {
    const dialog = await openWindow(user, 0);
    await user.click(dialog.getAllByRole('button').at(-1) as HTMLElement);
  },
});

readsInArabic('Somebody that cannot be found', {
  ...list,
  open: async (user) => {
    await openPeople(user);
    await user.type(screen.getAllByRole('combobox').at(-1) as HTMLElement, 'زز');
    await screen.findByText(/«زز»|« زز »/);
  },
});

readsInArabic('Somebody that cannot be written to', {
  ...list,
  open: async (user) => {
    const dialog = await openPeople(user);
    await user.click(screen.getAllByRole('option')[0] as HTMLElement);
    await user.click(dialog.getAllByRole('button').at(-1) as HTMLElement);
    await dialog.findByRole('alert');
  },
});

readsInArabic('The conversations of a family', { ...list, role: 'PARENT', open: openPeople });

readsInArabic('A conversation whose earlier messages do not come, nor the new one go', {
  ...thread,
  open: async (user) => {
    await user.click(within(await screen.findByRole('log')).getByRole('button'));
    await screen.findByRole('alert');
    await user.type(screen.getByRole('textbox'), 'شكرًا');
    await user.click(screen.getAllByRole('button').at(-1) as HTMLElement);
    await screen.findAllByRole('alert');
  },
});

readsInArabic('A conversation with somebody who left', {
  ...thread,
  routes: {
    ...ROUTES,
    '/api/messaging/conversations/c1': () => conversation('c1', {}, { active: false }),
  },
});

readsInArabic('A conversation that does not exist', {
  ...thread,
  routes: {
    ...ROUTES,
    '/api/messaging/conversations/c1': () => refuse(404, { code: 'CONVERSATION_NOT_FOUND' }),
  },
});
