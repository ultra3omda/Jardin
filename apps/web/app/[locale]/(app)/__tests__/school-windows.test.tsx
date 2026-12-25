import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { clientSources } from '@/lib/api/__tests__/client-sources';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { useToastStore } from '@/lib/ui/use-toast';
import fr from '@/messages/fr/index';

import { CLASSROOM_WINDOWS } from './classroom-windows';
import { OFFICE_WINDOWS } from './office-windows';
import { REGISTER_WINDOWS } from './register-windows';
import { expectKept, fillIn, SCHOOL, type SendingWindow } from './sending-window';

/**
 * A window stays open until the server has answered: closed before, it takes the reason of a
 * refusal away, and what was typed; and the answer that comes late closes the next one.
 */
const WINDOWS = [...CLASSROOM_WINDOWS, ...OFFICE_WINDOWS, ...REGISTER_WINDOWS];

/** What closes a window without doing what it is for. */
const CLOSES = /^(Annuler|Retour|Fermer|Terminé|Fermer la fenêtre)$/;
const waysOut = () =>
  within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .filter(({ textContent, ariaLabel }) => CLOSES.test(ariaLabel ?? textContent ?? ''));

/** Like a page: the window is there until it asks to be closed. */
function Opened({ window }: Pick<SendingWindow, 'window'>) {
  const [isOpen, setOpen] = useState(true);
  return isOpen ? window(() => setOpen(false)) : null;
}

/** Escape and a press around the panel, then what a phone sends for its back gesture. */
async function tryToLeave(user: ReturnType<typeof userEvent.setup>) {
  const front = screen.getByRole('dialog');
  fireEvent.keyDown(front, { key: 'Escape' });
  await user.click(front);
  fireEvent(front, new Event('cancel', { cancelable: true }));
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-24T09:00:00Z'), toFake: ['Date'] });
});
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
  vi.useRealTimers();
});

const named = WINDOWS.map((each) => [each.file, each.send, each] as const);
describe.each(named)('%s: %s', (_file, _send, { window, opener, typed = {}, ...each }) => {
  it('stays open until the server has answered, and says why it refused', async () => {
    let answer: (refusal: unknown) => void = () => undefined;
    const requests = fakeSchoolRoutes({
      ...SCHOOL,
      ...each.reads,
      [each.sent]: () => new Promise((resolve) => (answer = resolve)),
    });
    signIn(each.role ?? 'SCHOOL_ADMIN');
    const user = userEvent.setup();
    renderScreen(
      <>
        <Toaster />
        <Opened window={window} />
      </>,
    );
    if (opener) await user.click(await screen.findByRole('button', { name: opener }));
    for (const [name, value] of Object.entries(typed)) await fillIn(user, name, value);
    await user.click(
      await within(screen.getByRole('dialog')).findByRole('button', { name: each.send }),
    );
    await waitFor(() =>
      expect(requests.map(({ method, path }) => `${method} ${path}`)).toContain(each.sent),
    );

    expect(waysOut()).not.toEqual([]);
    for (const button of waysOut()) expect(button).toBeDisabled();
    await tryToLeave(user);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    answer(refuseWith(503, 'DOWN'));
    const why = await within(screen.getByRole('dialog')).findByText(fr.errors.status.unavailable, {
      exact: false,
    });
    expect(why.closest('[role="alert"]')).not.toBeNull();
    await waitFor(() => waysOut().forEach((button) => expect(button).toBeEnabled()));
    for (const [name, value] of Object.entries(typed)) expectKept(name, value);
    await user.click(waysOut().at(-1)!);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

/** Tested with what they give only once: a password, or the link of an invitation. */
const GIVEN_ONCE = [
  'admin/invite-tokens/_components/create-invite-modal.tsx',
  'components/accounts/create-account-dialog.tsx',
  'components/admin/invite-director-dialog.tsx',
];

const NOTHING_TO_HOLD = [
  // It only reads.
  'activities/report-reader.tsx',
  // Closed before the answer, it leaves the person on the page: its own test says so.
  'messages/new-message-modal.tsx',
  // They lead to another page.
  'components/app-shell/command-palette.tsx',
  'components/app-shell/phone-menu.tsx',
  // The registers open their windows with it, and say when they are busy.
  'components/crud/crud-modal.tsx',
  // It closes on the choice, and the question underneath waits for the answer.
  'components/students/open-balance.tsx',
];

/** Opened by their own tests: here, each only has to say when its answer is awaited. */
const ABOUT_MONEY =
  /^(billing|caisse|depenses|fournisseurs|frais)\/|^components\/crud\/question-modal\.tsx$/;

/** Their answer stays on this page: what follows it says itself how it ended. */
const QUESTIONS_THAT_SEND_NOTHING = [
  'classes/[id]/grades/grades-client.tsx',
  'classes/[id]/grades/score-cell.tsx',
  'frais/affectation/take-back-dialog.tsx',
  'components/app-shell/leave-question.tsx',
  'components/attendance/class-day-filter.tsx',
];

/** What all windows are made of is tested apart. */
const sources = clientSources
  .filter(({ path }) => !path.startsWith('components/ui/'))
  .map(({ path, code }) => ({ file: path.replace('app/[locale]/(app)/', ''), code }));

describe('A new window', () => {
  it('is known here, so that nobody forgets that its answer takes time', () => {
    const found = sources
      .filter(({ code }) => /<(Modal|CrudModal|dialog)\b/.test(code))
      .map(({ file }) => file);
    const known = new Set([...WINDOWS.map(({ file }) => file), ...GIVEN_ONCE, ...NOTHING_TO_HOLD]);

    expect(found.length).toBeGreaterThan(40);
    expect(found.filter((file) => !known.has(file) && !ABOUT_MONEY.test(file))).toEqual([]);
  });

  it('says when its answer is awaited, if it is about money', () => {
    const silent = sources
      .filter(({ file, code }) => ABOUT_MONEY.test(file) && /<Modal\b/.test(code))
      .filter(({ code }) => !/\bisBusy=/.test(code))
      .map(({ file }) => file);
    // This one only says that the till is closed.
    expect(silent).toEqual(['caisse/till-closed.tsx']);
  });

  it('says when its answer is awaited, if it asks a question', () => {
    const silent = sources.flatMap(({ file, code }) =>
      code
        .split('<ConfirmDialog')
        .slice(1)
        .filter((props) => !/\bloading=/.test(props.slice(0, props.indexOf('/>'))))
        .map(() => file),
    );
    expect(silent).toEqual(QUESTIONS_THAT_SEND_NOTHING);
  });
});
