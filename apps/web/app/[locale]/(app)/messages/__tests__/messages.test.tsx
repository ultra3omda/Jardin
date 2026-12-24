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
import MessagesPage from '../page';
import { ME, conversationWith, message } from './fake-conversations';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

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
afterEach(closeSchool);

describe('Starting a conversation', () => {
  it('finds a parent by the name of the child, and opens the conversation', async () => {
    const sent = schoolWith([conversationWith()], {
      [`POST ${CONVERSATIONS}`]: () => conversationWith({}, { id: 'c9' }),
    });
    renderScreen(<MessagesPage />);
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

  it('stays on the page when the window was closed before the answer', async () => {
    let arrive: (conversation: unknown) => void = () => undefined;
    schoolWith([conversationWith()], {
      [`POST ${CONVERSATIONS}`]: () => new Promise((resolve) => (arrive = resolve)),
    });
    renderScreen(<MessagesPage />);
    const user = userEvent.setup();
    await choose(user, 'lina ben', 'Nadia Ben Ali Parent de Lina Ben Ali, Élyes Ben Ali');
    await user.click(screen.getByRole('button', { name: 'Écrire' }));

    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    await act(async () => arrive(conversationWith({}, { id: 'c9' })));

    expect(useRouter().push).not.toHaveBeenCalled();
  });

  it('offers people before anything is typed', async () => {
    schoolWith([]);
    renderScreen(<MessagesPage />);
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
    renderScreen(<MessagesPage />);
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
    renderScreen(<MessagesPage />);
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
    renderScreen(<MessagesPage />);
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
    renderScreen(<MessagesPage />);

    const empty = await screen.findByRole('status', { name: 'Aucune conversation' });

    expect(empty).toHaveTextContent('Vos échanges apparaîtront ici.');
    expect(empty).not.toHaveTextContent('fiche');
    await userEvent.click(screen.getByRole('button', { name: "Écrire à quelqu'un" }));
    expect(screen.getByRole('dialog', { name: 'Nouveau message' })).toBeVisible();
  });
});

describe('List of conversations', () => {
  it('shows with whom, the last message, its time at the school and what is unread', async () => {
    // Half past midnight at the school, the evening before in universal time.
    const last = message('m1', 'nadia', 'Lina est malade.', '2026-12-22T23:30:00.000Z');
    schoolWith([conversationWith({}, { lastMessage: last, unreadCount: 2 })]);
    renderScreen(<MessagesPage />);

    const link = await screen.findByRole('link', { name: /Nadia Ben Ali/ });

    expect(link).toHaveAttribute('href', '/messages/c1');
    expect(link).toHaveTextContent('Lina est malade.');
    expect(link).toHaveTextContent('23 déc. 2026, 00:30');
    expect(link).toHaveAccessibleName(/2 messages non lus/);
  });

  it('keeps the date in order on a page in Arabic', async () => {
    schoolWith([conversationWith({})]);
    renderScreen(<MessagesPage />);

    // It starts with a number, which a page that runs the other way moves to its end.
    expect(await screen.findByText(/\d{2}:\d{2}$/)).toHaveAttribute('dir', 'auto');
  });

  it('says who has left the school', async () => {
    const last = message('m1', ME, 'Merci', '2026-12-22T09:00:00.000Z');
    schoolWith([conversationWith({ active: false }, { lastMessage: last })]);
    renderScreen(<MessagesPage />);

    const link = await screen.findByRole('link', { name: /Nadia Ben Ali/ });

    expect(link).toHaveTextContent("N'est plus dans l'établissement");
    expect(link).toHaveTextContent('Vous : Merci');
  });

  it('lets a last message in Arabic run from right to left', async () => {
    const last = message('m1', ME, 'صباح الخير!', '2026-12-22T09:00:00.000Z');
    schoolWith([conversationWith({}, { lastMessage: last })]);
    renderScreen(<MessagesPage />);

    const text = await screen.findByText('صباح الخير!');

    expect(text).toHaveAttribute('dir', 'auto');
    expect(text.parentElement).toHaveTextContent('Vous : صباح الخير!');
  });

  it('gives the conversations page by page', async () => {
    const sent = schoolWith([], {
      [`GET ${CONVERSATIONS}`]: ({ query }) =>
        pageOf([conversationWith({ lastName: `Page ${query.get('page')}` })], 26),
    });
    renderScreen(<MessagesPage />);
    await screen.findByRole('link', { name: /Nadia Page 1/ });
    expect(screen.getByText('26 conversations')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    expect(await screen.findByRole('link', { name: /Nadia Page 2/ })).toBeVisible();
    expect(sent.at(-1)?.query.get('pageSize')).toBe('25');
  });
});
