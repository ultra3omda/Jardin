import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { useRouter } from '@/lib/api/__tests__/fake-navigation';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import MessagesLayout from '../layout';
import MessagesPage from '../page';
import { ME, conversationWith, message } from './fake-conversations';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('@/lib/messaging/live-messages', () => ({ listenToMessages: () => () => undefined }));

/** The page as it is served: inside the frame that draws the list beside it. */
const Messages = () => (
  <MessagesLayout>
    <MessagesPage />
  </MessagesLayout>
);

const CONVERSATIONS = '/api/messaging/conversations';
const CONTACTS = '/api/messaging/contacts';

const contact = (userId: string, name: string, role: string, about: string[] = []) => {
  const [firstName, ...lastName] = name.split(' ');
  return { userId, firstName, lastName: lastName.join(' '), role, about };
};
const SALMA = contact('salma', 'Salma Trabelsi', 'SCHOOL_ADMIN');
const NADIA = contact('nadia', 'Nadia Ben Ali', 'PARENT', ['Lina Ben Ali', 'Élyes Ben Ali']);

type Routes = Parameters<typeof fakeSchoolRoutes>[0];
const pageOf = (items: unknown[], total = items.length) => ({
  items,
  total,
  page: 1,
  pageSize: 25,
});

/** A school with these conversations, and a contact list that answers to the search. */
function schoolWith(conversations: unknown[], routes: Routes = {}): SentRequest[] {
  return fakeSchoolRoutes({
    [`GET ${CONVERSATIONS}`]: () => pageOf(conversations),
    [`GET ${CONTACTS}`]: ({ query }) => pageOf(query.get('search') ? [NADIA] : [SALMA, NADIA]),
    ...routes,
  });
}

/** Opens the window, looks for somebody and chooses the only one found. */
async function choose(user: ReturnType<typeof userEvent.setup>, search: string, option: string) {
  await user.click(await screen.findByRole('button', { name: 'Nouveau message' }));
  await user.click(screen.getByRole('combobox', { name: 'Destinataire' }));
  await user.type(screen.getByRole('combobox', { name: 'Rechercher une personne' }), search);
  await user.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  signIn('TEACHER');
  inSchoolOf('PRIMARY_SCHOOL');
  useRouter().push.mockClear();
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('Starting a conversation', () => {
  it('finds a parent by the name of the child, and opens the conversation', async () => {
    const sent = schoolWith([conversationWith()], {
      [`POST ${CONVERSATIONS}`]: () => conversationWith({}, { id: 'c9' }),
    });
    renderScreen(<Messages />);
    const user = userEvent.setup();

    await choose(user, 'lina ben', 'Nadia Ben Ali Parent de Lina Ben Ali, Élyes Ben Ali');
    await user.click(screen.getByRole('button', { name: 'Écrire' }));

    await waitFor(() => expect(useRouter().push).toHaveBeenCalledWith('/messages/c9'));
    expect(sent.find(({ method }) => method === 'POST')?.body).toEqual({
      recipientUserId: 'nadia',
    });
    const searches = sent.filter(({ path }) => path === CONTACTS).map(({ query }) => query);
    expect(searches.map((query) => query.get('search'))).toEqual([null, 'lina ben']);
  });

  it('shows the new conversation in the list, which stays on screen beside it', async () => {
    const conversations = [conversationWith()];
    const sent = schoolWith([], {
      [`GET ${CONVERSATIONS}`]: () => pageOf(conversations),
      [`POST ${CONVERSATIONS}`]: () => {
        const opened = conversationWith({ firstName: 'Salma' }, { id: 'c9' });
        conversations.push(opened);
        return opened;
      },
    });
    renderScreen(<Messages />);
    const user = userEvent.setup();
    await choose(user, 'lina ben', 'Nadia Ben Ali Parent de Lina Ben Ali, Élyes Ben Ali');
    expect(screen.queryByRole('link', { name: /Salma Ben Ali/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Écrire' }));

    expect(await screen.findByRole('link', { name: /Salma Ben Ali/ })).toHaveAttribute(
      'href',
      '/messages/c9',
    );
    expect(sent.filter(({ method }) => method === 'POST')).toHaveLength(1);
  });

  it('stays on the page when the window was closed before the answer', async () => {
    let arrive: (conversation: unknown) => void = () => undefined;
    schoolWith([conversationWith()], {
      [`POST ${CONVERSATIONS}`]: () => new Promise((resolve) => (arrive = resolve)),
    });
    renderScreen(<Messages />);
    const user = userEvent.setup();
    await choose(user, 'lina ben', 'Nadia Ben Ali Parent de Lina Ben Ali, Élyes Ben Ali');
    await user.click(screen.getByRole('button', { name: 'Écrire' }));

    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    await act(async () => arrive(conversationWith({}, { id: 'c9' })));

    expect(useRouter().push).not.toHaveBeenCalled();
  });

  it('offers people before anything is typed', async () => {
    schoolWith([]);
    renderScreen(<Messages />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Nouveau message' }));
    await user.click(screen.getByRole('combobox', { name: 'Destinataire' }));

    expect(await screen.findByRole('option', { name: 'Salma Trabelsi Direction' })).toBeVisible();
  });

  it('tells a parent which class a teacher has', async () => {
    signIn('PARENT');
    schoolWith([], {
      [`GET ${CONTACTS}`]: () => pageOf([contact('t', 'Amine Zouari', 'TEACHER', ['CP-A'])]),
    });
    renderScreen(<Messages />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Nouveau message' }));
    await user.click(screen.getByRole('combobox', { name: 'Destinataire' }));

    expect(
      await screen.findByRole('option', { name: 'Amine Zouari Enseignant, CP-A' }),
    ).toBeVisible();
  });

  it('says in the window why somebody cannot be written to', async () => {
    schoolWith([], {
      [`POST ${CONVERSATIONS}`]: () => refuseWith(404, 'RECIPIENT_NOT_FOUND'),
    });
    renderScreen(<Messages />);
    const user = userEvent.setup();

    await choose(user, 'nadia', 'Nadia Ben Ali Parent de Lina Ben Ali, Élyes Ben Ali');
    await user.click(screen.getByRole('button', { name: 'Écrire' }));

    const dialog = screen.getByRole('dialog', { name: 'Nouveau message' });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Vous ne pouvez pas écrire à cette personne.',
    );
    expect(useRouter().push).not.toHaveBeenCalled();
  });

  it('asks whom to write to when nobody was chosen', async () => {
    const sent = schoolWith([]);
    renderScreen(<Messages />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Nouveau message' }));
    await user.click(screen.getByRole('button', { name: 'Écrire' }));

    expect(screen.getByRole('combobox', { name: 'Destinataire' })).toHaveAccessibleDescription(
      /Ce champ est obligatoire/,
    );
    expect(sent.some(({ method }) => method === 'POST')).toBe(false);
  });

  it('is what an empty list invites to', async () => {
    schoolWith([]);
    renderScreen(<Messages />);

    const empty = await screen.findByRole('status', { name: 'Aucune conversation' });

    expect(empty).toHaveTextContent('Vos échanges apparaîtront ici.');
    expect(empty).not.toHaveTextContent('fiche');
    await userEvent.click(screen.getByRole('button', { name: "Écrire à quelqu'un" }));
    expect(screen.getByRole('dialog', { name: 'Nouveau message' })).toBeVisible();
  });
});

describe('List of conversations', () => {
  it('shows with whom, the last message, its time at the school and what is unread', async () => {
    // Half past midnight at the school, the evening before in universal time: it is of today
    // there, and its hour is enough.
    vi.setSystemTime('2026-12-23T10:00:00.000Z');
    const last = message('m1', 'nadia', 'Lina est malade.', '2026-12-22T23:30:00.000Z');
    schoolWith([conversationWith({}, { lastMessage: last, unreadCount: 2 })]);
    renderScreen(<Messages />);

    const link = await screen.findByRole('link', { name: /Nadia Ben Ali/ });

    expect(link).toHaveAttribute('href', '/messages/c1');
    expect(link).toHaveTextContent('Lina est malade.');
    expect(within(link).getByText('00:30')).toHaveAttribute('datetime', last.createdAt);
    expect(link).toHaveAccessibleName(/2 messages non lus/);
  });

  it.each([
    ['the day before', '2026-12-22T09:00:00.000Z', 'mardi'],
    ['six days before', '2026-12-17T09:00:00.000Z', 'jeudi'],
    [
      'a week before, when the day of the week would be taken for the last one',
      '2026-12-16T09:00:00.000Z',
      '16/12/2026',
    ],
  ])('says the day of a last message of %s', async (_when, createdAt, written) => {
    vi.setSystemTime('2026-12-23T10:00:00.000Z');
    const last = message('m1', 'nadia', 'Merci', createdAt);
    schoolWith([conversationWith({}, { lastMessage: last })]);
    renderScreen(<Messages />);

    const link = await screen.findByRole('link', { name: /Nadia Ben Ali/ });

    expect(within(link).getByText(written)).toHaveAttribute('datetime', createdAt);
  });

  it('tells what is unread by the weight of the name and a count in the colour that acts', async () => {
    const last = message('m1', 'nadia', 'Merci', '2026-12-22T09:00:00.000Z');
    schoolWith([
      conversationWith({}, { lastMessage: last, unreadCount: 2 }),
      conversationWith({ firstName: 'Salma' }, { id: 'c2', lastMessage: last }),
    ]);
    renderScreen(<Messages />);

    const unread = await screen.findByRole('link', { name: /Nadia Ben Ali/ });
    const read = screen.getByRole('link', { name: /Salma Ben Ali/ });

    expect(within(unread).getByText('Nadia Ben Ali')).toHaveClass('font-semibold');
    expect(within(unread).getByText('2')).toHaveClass('bg-primary', 'text-primary-foreground');
    expect(within(read).getByText('Salma Ben Ali')).toHaveClass('font-medium');
    // No coloured ground behind the line: the count and the weight say it.
    expect(unread.className).toBe(read.className);
  });

  it('keeps the date in order on a page in Arabic', async () => {
    schoolWith([conversationWith({})]);
    renderScreen(<Messages />);

    // It starts with a number, which a page that runs the other way moves to its end.
    expect(await screen.findByText('01/12/2026')).toHaveAttribute('dir', 'auto');
  });

  it('says who has left the school', async () => {
    const last = message('m1', ME, 'Merci', '2026-12-22T09:00:00.000Z');
    schoolWith([conversationWith({ active: false }, { lastMessage: last })]);
    renderScreen(<Messages />);

    const link = await screen.findByRole('link', { name: /Nadia Ben Ali/ });

    expect(link).toHaveTextContent("N'est plus dans l'établissement");
    expect(link).toHaveTextContent('Vous : Merci');
  });

  it('lets a last message in Arabic run from right to left', async () => {
    const last = message('m1', ME, 'صباح الخير!', '2026-12-22T09:00:00.000Z');
    schoolWith([conversationWith({}, { lastMessage: last })]);
    renderScreen(<Messages />);

    const text = await screen.findByText('صباح الخير!');

    expect(text).toHaveAttribute('dir', 'auto');
    expect(text.parentElement).toHaveTextContent('Vous : صباح الخير!');
  });

  it('gives the conversations page by page', async () => {
    const sent = schoolWith([], {
      [`GET ${CONVERSATIONS}`]: ({ query }) =>
        pageOf([conversationWith({ lastName: `Page ${query.get('page')}` })], 26),
    });
    renderScreen(<Messages />);
    await screen.findByRole('link', { name: /Nadia Page 1/ });
    expect(screen.getByText('26 conversations')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    expect(await screen.findByRole('link', { name: /Nadia Page 2/ })).toBeVisible();
    expect(sent.at(-1)?.query.get('pageSize')).toBe('25');
  });
});
