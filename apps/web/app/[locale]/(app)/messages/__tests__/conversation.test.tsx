import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Message } from '@/lib/api/messaging';
import { browserTab, closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { listenToMessages, type MessageNews } from '@/lib/messaging/live-messages';
import ConversationPage from '../[id]/page';
import { ME, conversationWith, message } from './fake-conversations';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('@/lib/messaging/live-messages', () => ({ listenToMessages: vi.fn() }));

const CONVERSATION = '/api/messaging/conversations/c1';
const ASKED = message('m1', 'nadia', 'Lina peut-elle sortir à 15 h ?', '2026-12-22T09:00:00.000Z');
const ANSWERED = message('m2', ME, 'Oui, bien sûr.', '2026-12-22T09:05:00.000Z');

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

/** A school where the teacher has this conversation with Nadia. */
function schoolWith(items: Message[], routes: Routes = {}): SentRequest[] {
  return fakeSchoolRoutes({
    [`GET ${CONVERSATION}`]: () => conversationWith(),
    [`GET ${CONVERSATION}/messages`]: () => ({ items, hasMore: false }),
    [`POST ${CONVERSATION}/read`]: () => null,
    'POST /api/messaging/messages': ({ body }) =>
      message('sent', ME, (body as Message).body, '2026-12-23T08:00:00.000Z'),
    ...routes,
  });
}

const Conversation = () => <ConversationPage params={{ id: 'c1' }} />;
const log = () => screen.getByRole('log', { name: 'Messages' });
const field = () => screen.findByRole('textbox', { name: 'Écrire un message' });
const send = () => userEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
const timesRead = (sent: SentRequest[]) => sent.filter(({ path }) => path.endsWith('/read')).length;

/** Somebody writes while the page is open. */
function receive(received: Message): void {
  const { onMessage } = vi.mocked(listenToMessages).mock.lastCall![0];
  act(() =>
    onMessage({ conversationId: received.conversationId, message: received } as MessageNews),
  );
}

beforeEach(() => {
  signIn('TEACHER');
  inSchoolOf('PRIMARY_SCHOOL');
  vi.mocked(listenToMessages).mockReturnValue(() => undefined);
});
afterEach(() => {
  closeSchool();
  vi.restoreAllMocks();
});

describe('A conversation', () => {
  it('says with whom it is, and who wrote each message', async () => {
    schoolWith([ASKED, ANSWERED]);
    renderScreen(<Conversation />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Nadia Ben Ali' })).toBeVisible();
    const [asked, answered] = await within(log()).findAllByRole('listitem');
    expect(asked).toHaveTextContent('Nadia Ben Ali : Lina peut-elle sortir à 15 h ?');
    expect(answered).toHaveTextContent('Vous : Oui, bien sûr.');
  });

  it('lets a message in Arabic run from right to left', async () => {
    const body = 'صباح الخير!';
    schoolWith([message('m3', 'nadia', body, '2026-12-22T09:10:00.000Z')]);
    renderScreen(<Conversation />);

    const text = await within(log()).findByText(body);

    expect(text).toHaveAttribute('dir', 'auto');
    // Its first letters set the direction: the name of its author must stay out of it.
    expect(text.textContent).toBe(body);
    expect(await field()).toHaveAttribute('dir', 'auto');
  });

  it('scrolls in its own frame, with the names only read aloud', async () => {
    schoolWith([ASKED]);
    renderScreen(<Conversation />);

    const author = await within(log()).findByText('Nadia Ben Ali :');

    // They are taken out of the flow: without a positioned frame they lengthen the page.
    expect(author).toHaveClass('sr-only');
    expect(log()).toHaveClass('relative', 'overflow-y-auto');
  });

  it('gives the day and the time of the school', async () => {
    // Half past midnight at the school, the evening before in universal time.
    const atNight = message('m3', 'nadia', 'Bonne nuit', '2026-12-22T23:30:00.000Z');
    schoolWith([ASKED, atNight]);
    renderScreen(<Conversation />);

    const days = await within(log()).findAllByRole('heading', { level: 2 });

    expect(days.map(({ textContent }) => textContent)).toEqual([
      'mardi 22 décembre 2026',
      'mercredi 23 décembre 2026',
    ]);
    expect(within(log()).getAllByRole('listitem')[1]).toHaveTextContent('00:30');
  });

  it('keeps a message just sent when it is opened again', async () => {
    let readings = 0;
    schoolWith([], {
      // The second reading takes its time: what shows meanwhile is what the page remembers.
      [`GET ${CONVERSATION}/messages`]: () =>
        ++readings === 1 ? { items: [ASKED], hasMore: false } : new Promise(() => undefined),
    });
    function Tab() {
      const [isOpen, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(!isOpen)}>Changer de page</button>
          {isOpen && <Conversation />}
        </>
      );
    }
    renderScreen(<Tab />);

    await userEvent.type(await field(), 'Bien reçu');
    await send();
    expect(await within(log()).findByText('Bien reçu')).toBeVisible();
    expect(await field()).toHaveValue('');

    await userEvent.click(screen.getByRole('button', { name: 'Changer de page' }));
    expect(screen.queryByRole('log')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Changer de page' }));

    expect(within(log()).getByText('Bien reçu')).toBeVisible();
  });

  it('shows once a message that arrives, and marks it as read', async () => {
    const sent = schoolWith([ANSWERED]);
    renderScreen(<Conversation />);
    await within(log()).findByText('Oui, bien sûr.');
    expect(timesRead(sent)).toBe(0);

    const thanks = message('m4', 'nadia', 'Merci beaucoup', '2026-12-22T09:06:00.000Z');
    receive(thanks);
    receive(thanks);

    expect(await within(log()).findAllByText('Merci beaucoup')).toHaveLength(1);
    await waitFor(() => expect(timesRead(sent)).toBe(1));
  });

  it('leaves a message unread until the tab where it arrives is looked at', async () => {
    const tab = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const sent = schoolWith([ASKED]);
    renderScreen(<Conversation />);
    await within(log()).findByText(ASKED.body);
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(timesRead(sent)).toBe(0);

    tab.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));

    await waitFor(() => expect(timesRead(sent)).toBe(1));
  });

  it('keeps a message that arrives while the others are being read again', async () => {
    const thanks = message('m4', 'nadia', 'Merci beaucoup', '2026-12-22T09:06:00.000Z');
    let answerLate = (_: unknown): void => undefined;
    const answers = [
      { items: [ANSWERED], hasMore: false },
      new Promise((resolve) => (answerLate = resolve)),
      { items: [ANSWERED, thanks], hasMore: false },
    ];
    const sent = schoolWith([], { [`GET ${CONVERSATION}/messages`]: () => answers.shift() });
    renderScreen(<Conversation />);
    await within(log()).findByText('Oui, bien sûr.');

    // Connected again: what was missed is asked for, just before the message is written.
    act(() => vi.mocked(listenToMessages).mock.lastCall![0].onConnect?.());
    receive(thanks);
    await within(log()).findByText('Merci beaucoup');
    answerLate({ items: [ANSWERED], hasMore: false });

    await waitFor(() => expect(answers).toHaveLength(0));
    await waitFor(() => expect(timesRead(sent)).toBe(1));
    expect(within(log()).getByText('Merci beaucoup')).toBeVisible();
  });

  it('says « Vu » as soon as the other person reads, without the page being opened again', async () => {
    let readAt: string | null = null;
    const sent = schoolWith([], {
      [`GET ${CONVERSATION}/messages`]: () => ({
        items: [{ ...ANSWERED, readAt }],
        hasMore: false,
      }),
    });
    const timesAsked = () => sent.filter(({ path }) => path.endsWith('/messages')).length;
    renderScreen(<Conversation />);
    const [mine] = await within(log()).findAllByRole('listitem');
    expect(mine).toHaveTextContent(/Envoyé$/);
    const { onRead } = vi.mocked(listenToMessages).mock.lastCall![0];

    // What I read myself, and what is read in another conversation, change nothing here.
    readAt = '2026-12-22T09:06:00.000Z';
    act(() => onRead?.({ conversationId: 'c1', readerId: ME, readAt: readAt! }));
    act(() => onRead?.({ conversationId: 'c2', readerId: 'nadia', readAt: readAt! }));
    expect(timesAsked()).toBe(1);

    act(() => onRead?.({ conversationId: 'c1', readerId: 'nadia', readAt: readAt! }));

    await waitFor(() => expect(within(log()).getByRole('listitem')).toHaveTextContent(/Vu$/));
  });

  it('leaves out what is written in another conversation', async () => {
    schoolWith([ASKED]);
    renderScreen(<Conversation />);
    await within(log()).findByText(ASKED.body);

    receive({ ...ANSWERED, id: 'x', conversationId: 'c2', body: 'Pour une autre famille' });

    expect(screen.queryByText('Pour une autre famille')).not.toBeInTheDocument();
  });
});

describe('When the frame of the messages gets shorter', () => {
  const HEIGHT = 200;
  let shorter: () => void;

  beforeEach(async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(tell: () => void) {
          shorter = tell;
        }
        observe = () => {};
        disconnect = () => {};
      },
    );
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(HEIGHT);
    schoolWith([ASKED, ANSWERED]);
    renderScreen(<Conversation />);
    await within(log()).findByText(ANSWERED.body);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('leaves the latest one in view', () => {
    // A banner comes above: the browser does not move them, and says nothing.
    log().scrollTop = HEIGHT / 2;
    shorter();

    expect(log().scrollTop).toBe(HEIGHT);
  });

  it('does not move somebody who reads further up', () => {
    log().scrollTop = 0;
    fireEvent.scroll(log());
    shorter();

    expect(log().scrollTop).toBe(0);
  });
});

describe('Older messages', () => {
  const ROW_HEIGHT = 100;

  it('come above those on screen, without moving them', async () => {
    // As tall as what it holds: jsdom has no layout.
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
      return this.querySelectorAll('li').length * ROW_HEIGHT;
    });
    const older = message('m0', 'nadia', 'Bonjour', '2026-10-05T09:00:00.000Z');
    const sent = schoolWith([], {
      [`GET ${CONVERSATION}/messages`]: ({ query }) =>
        query.get('before')
          ? { items: [older], hasMore: false }
          : { items: [ASKED, ANSWERED], hasMore: true },
    });
    renderScreen(<Conversation />);
    await within(log()).findByText(ASKED.body);
    await waitFor(() => expect(timesRead(sent)).toBe(1));
    expect(log().scrollTop).toBe(2 * ROW_HEIGHT);

    // The person goes up to the first message on screen.
    log().scrollTop = 0;
    fireEvent.scroll(log());
    await userEvent.click(screen.getByRole('button', { name: 'Messages précédents' }));

    await within(log()).findByText('Bonjour');
    const rows = within(log()).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Bonjour');
    expect(rows).toHaveLength(3);
    expect(sent.filter(({ query }) => query.get('before') === ASKED.id)).toHaveLength(1);
    expect(log().scrollTop).toBe(ROW_HEIGHT);
    expect(timesRead(sent)).toBe(1);
    // The button is gone with the last of them: the keyboard stays in the messages.
    expect(screen.queryByRole('button', { name: 'Messages précédents' })).not.toBeInTheDocument();
    expect(log()).toHaveFocus();
  });

  it('can be asked for again when they could not be read', async () => {
    let isDown = true;
    schoolWith([], {
      [`GET ${CONVERSATION}/messages`]: ({ query }) => {
        if (!query.get('before')) return { items: [ASKED], hasMore: true };
        if (isDown) return refuseWith(500, 'DOWN');
        return { items: [message('m0', ME, 'Bonjour', '2026-10-05T09:00:00Z')], hasMore: false };
      },
    });
    renderScreen(<Conversation />);

    await userEvent.click(await screen.findByRole('button', { name: 'Messages précédents' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les messages précédents.',
    );
    expect(within(log()).getByText(ASKED.body)).toBeVisible();

    isDown = false;
    await userEvent.click(screen.getByRole('button', { name: 'Messages précédents' }));
    expect(await within(log()).findByText('Bonjour')).toBeVisible();
  });
});

describe('What is being written', () => {
  it('waits while the person looks at something else, for them only', async () => {
    schoolWith([ASKED]);
    const { unmount } = renderScreen(<Conversation />);
    await userEvent.type(await field(), 'Oui, à 15 h');
    unmount();

    renderScreen(<ConversationPage params={{ id: 'c1' }} />);
    expect(await field()).toHaveValue('Oui, à 15 h');
    cleanup();

    signIn('TEACHER', 'somebody-else');
    renderScreen(<Conversation />);
    expect(await field()).toHaveValue('');
  });

  it('waits in its own conversation: another family is never shown it', async () => {
    schoolWith([ASKED], {
      'GET /api/messaging/conversations/c2': () => conversationWith({}, { id: 'c2' }),
      'GET /api/messaging/conversations/c2/messages': () => ({ items: [], hasMore: false }),
      'POST /api/messaging/conversations/c2/read': () => null,
    });
    const { unmount } = renderScreen(<Conversation />);
    await userEvent.type(await field(), 'Lina a oublié son manteau');
    unmount();

    renderScreen(<ConversationPage params={{ id: 'c2' }} />);

    expect(await field()).toHaveValue('');
  });
});

describe('A message of somebody who left before the answer', () => {
  const BODY = 'Oui, à 15 h';
  const SENT = message('sent', ME, BODY, '2026-12-23T08:00:00.000Z');
  let arrive: (answer: unknown) => void;
  let sent: SentRequest[];
  /** The same tab before and after: it knows what it has asked for. */
  let comeBack: () => void;

  beforeEach(async () => {
    sent = schoolWith([ASKED], {
      'POST /api/messaging/messages': () => new Promise((resolve) => (arrive = resolve)),
    });
    const Tab = browserTab();
    const openIt = () => render(<Conversation />, { wrapper: Tab });
    comeBack = () => void openIt();
    const { unmount } = openIt();
    await userEvent.type(await field(), BODY);
    await send();
    unmount();
  });

  it('is not offered again once sent', async () => {
    await act(async () => arrive(SENT));

    comeBack();

    await waitFor(async () => expect(await field()).toHaveValue(''));
  });

  it('is still on its way when they come back: it does not leave twice', async () => {
    comeBack();
    await field();
    expect(screen.getByRole('button', { name: 'Envoi…' })).toBeDisabled();
    await userEvent.type(await field(), '{Enter}');

    await act(async () => arrive(SENT));

    await waitFor(async () => expect(await field()).toHaveValue(''));
    expect(sent.filter(({ path }) => path === '/api/messaging/messages')).toHaveLength(1);
  });

  it('is said not to have been sent when it was refused meanwhile', async () => {
    await act(async () => arrive(refuseWith(400, 'RECIPIENT_INACTIVE')));

    comeBack();

    expect(await screen.findByRole('alert')).toHaveTextContent("n'est plus dans l'établissement");
    expect(await field()).toHaveValue(BODY);
  });
});

describe('When something fails', () => {
  it('does not take a failure for an empty conversation', async () => {
    let isDown = true;
    schoolWith([], {
      [`GET ${CONVERSATION}/messages`]: () =>
        isDown ? refuseWith(500, 'DOWN') : { items: [ASKED], hasMore: false },
    });
    renderScreen(<Conversation />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger les messages.',
    );
    expect(screen.queryByText(/Aucun message/)).not.toBeInTheDocument();

    isDown = false;
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await within(log()).findByText(ASKED.body)).toBeVisible();
  });

  it('says that a conversation does not exist, without a field to write in it', async () => {
    schoolWith([], {
      [`GET ${CONVERSATION}`]: () => refuseWith(404, 'CONVERSATION_NOT_FOUND'),
      [`GET ${CONVERSATION}/messages`]: () => refuseWith(404, 'CONVERSATION_NOT_FOUND'),
    });
    renderScreen(<Conversation />);

    expect(await screen.findByRole('alert')).toHaveTextContent("Cette conversation n'existe pas.");
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('keeps the text that could not be sent, and says why', async () => {
    schoolWith([ASKED], {
      'POST /api/messaging/messages': () =>
        refuseWith(400, 'RECIPIENT_INACTIVE', "Cette personne n'est plus dans l'établissement."),
    });
    renderScreen(<Conversation />);

    await userEvent.type(await field(), 'Lina est malade');
    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent("n'est plus dans l'établissement");
    expect(await field()).toHaveValue('Lina est malade');
  });
});

describe('When the other person has left', () => {
  it('explains it instead of offering to write, and offers somebody else', async () => {
    schoolWith([ASKED], {
      [`GET ${CONVERSATION}`]: () => conversationWith({ active: false }),
      'GET /api/messaging/contacts': () => ({ items: [], total: 0, page: 1, pageSize: 25 }),
    });
    renderScreen(<Conversation />);

    expect(await screen.findByText(/Nadia Ben Ali n'est plus dans l'établissement/)).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(await within(log()).findByText(ASKED.body)).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: "Écrire à quelqu'un d'autre" }));
    expect(screen.getByRole('dialog', { name: 'Nouveau message' })).toBeVisible();
  });
});
