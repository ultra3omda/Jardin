import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';

import ConversationPage from '../[id]/page';
import MessagesLayout from '../layout';
import MessagesPage from '../page';
import { ME, conversationWith, message } from './fake-conversations';

/** The address of the page, which says whether a conversation is open. */
const address = vi.hoisted(() => ({ path: '/messages' }));

vi.mock('@/i18n/routing', async () => ({
  ...(await import('@/lib/api/__tests__/fake-navigation')),
  usePathname: () => address.path,
}));
vi.mock('@/lib/messaging/live-messages', () => ({ listenToMessages: () => () => undefined }));

const CONVERSATIONS = '/api/messaging/conversations';
const ASKED = message('m1', 'nadia', 'Lina peut-elle sortir ?', '2026-12-22T09:00:00.000Z');
const ANSWERED = message('m2', ME, 'Oui, bien sûr.', '2026-12-22T09:05:00.000Z');

/** A school with two conversations, the first of which can be opened. */
function school(messages = [ASKED, ANSWERED], conversations?: unknown[]): void {
  const listed = conversations ?? [
    conversationWith({}, { lastMessage: ASKED }),
    conversationWith({ firstName: 'Salma' }, { id: 'c2', lastMessage: ASKED }),
  ];
  fakeSchoolRoutes({
    [`GET ${CONVERSATIONS}`]: () => ({
      items: listed,
      total: listed.length,
      page: 1,
      pageSize: 25,
    }),
    [`GET ${CONVERSATIONS}/c1`]: () => conversationWith(),
    [`GET ${CONVERSATIONS}/c1/messages`]: () => ({ items: messages, hasMore: false }),
    [`POST ${CONVERSATIONS}/c1/read`]: () => null,
  });
}

const openList = () =>
  renderScreen(
    <MessagesLayout>
      <MessagesPage />
    </MessagesLayout>,
  );

function openConversation() {
  address.path = '/messages/c1';
  return renderScreen(
    <MessagesLayout>
      <ConversationPage params={{ id: 'c1' }} />
    </MessagesLayout>,
  );
}

/** The two panes of the frame: the list, then what is read. */
const panes = (container: HTMLElement) =>
  Array.from(container.querySelector('[data-fills-screen]')!.children) as HTMLElement[];

beforeEach(() => {
  signIn('TEACHER');
  inSchoolOf('PRIMARY_SCHOOL');
  address.path = '/messages';
});
afterEach(closeSchool);

describe('The list alone', () => {
  it('is the page: its title, the conversations and where one will be read', async () => {
    school();
    const { container } = openList();

    expect(await screen.findByRole('heading', { level: 1, name: 'Messages' })).toBeVisible();
    expect(await screen.findByRole('link', { name: /Nadia Ben Ali/ })).not.toHaveAttribute(
      'aria-current',
    );
    expect(screen.getByText('Choisissez une conversation')).toBeInTheDocument();
    // A phone has room for the list only; from 1024 pixels the place of a conversation is beside.
    const [list, reading] = panes(container);
    expect(list).toHaveClass('flex', 'lg:w-[22rem]');
    expect(list).not.toHaveClass('hidden');
    expect(reading).toHaveClass('hidden', 'lg:block');
  });

  it('has one filled button, the one that starts a conversation', async () => {
    school();
    openList();
    await screen.findByRole('link', { name: /Nadia Ben Ali/ });

    expect(screen.getByRole('button', { name: 'Nouveau message' })).toHaveClass('bg-primary');
  });

  it('leaves the filled button to the empty list', async () => {
    school([], []);
    openList();

    const empty = await screen.findByRole('status', { name: 'Aucune conversation' });

    expect(within(empty).getByRole('button', { name: "Écrire à quelqu'un" })).toHaveClass(
      'bg-primary',
    );
    expect(screen.getByRole('button', { name: 'Nouveau message' })).not.toHaveClass('bg-primary');
  });
});

describe('A conversation beside the list', () => {
  it('keeps the list, with the conversation that is read marked in it', async () => {
    school();
    const { container } = openConversation();

    expect(await screen.findByRole('heading', { level: 1, name: 'Nadia Ben Ali' })).toBeVisible();
    // One title for the page: the list keeps its name a level under.
    expect(screen.getByRole('heading', { level: 2, name: 'Messages' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Nadia Ben Ali/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: /Salma Ben Ali/ })).not.toHaveAttribute('aria-current');
    // A phone has room for the conversation only.
    const [list, reading] = panes(container);
    expect(list).toHaveClass('hidden', 'lg:flex');
    expect(reading).not.toHaveClass('hidden');
  });

  it('leaves the filled button to « Envoyer »', async () => {
    school();
    openConversation();

    expect(await screen.findByRole('button', { name: 'Envoyer' })).toHaveClass('bg-primary');
    expect(screen.getByRole('button', { name: 'Nouveau message' })).not.toHaveClass('bg-primary');
  });
});

describe('The bubbles of a conversation', () => {
  const bubbles = async () => within(await screen.findByRole('log')).findAllByRole('listitem');

  it('are at the end for mine, on the soft colour that acts, and at the start for the others', async () => {
    school();
    openConversation();

    const [theirs, mine] = await bubbles();

    expect(theirs).toHaveClass('items-start');
    expect(theirs!.firstElementChild).toHaveClass('bg-card', 'border-hairline', 'rounded-s-2xl');
    expect(mine).toHaveClass('items-end');
    expect(mine!.firstElementChild).toHaveClass('bg-primary/10', 'rounded-e-2xl');
  });

  it('say under the last one sent that it left', async () => {
    const earlier = message('m0', ME, 'Bonjour', '2026-12-22T08:00:00.000Z');
    school([earlier, ASKED, ANSWERED]);
    openConversation();

    const [first, , last] = await bubbles();

    expect(last).toHaveTextContent(/Envoyé$/);
    expect(first).not.toHaveTextContent('Envoyé');
  });

  it('say that it was seen once the other person has read it', async () => {
    school([ASKED, { ...ANSWERED, readAt: '2026-12-22T09:06:00.000Z' }]);
    openConversation();

    const [theirs, mine] = await bubbles();

    expect(mine).toHaveTextContent(/Vu$/);
    expect(theirs).not.toHaveTextContent(/Vu$|Envoyé$/);
  });
});
