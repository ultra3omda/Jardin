/**
 * A sheet stays open until the server has answered: closed before, it takes the reason of a
 * refusal away, and what was typed; and the answer that comes late closes the next one.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { Modal, Platform } from 'react-native';

import { DeleteDialog } from '@/components/ui/delete-dialog';
import { queryClient } from '@/lib/query-client';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { CLASSROOM_SHEETS } from './support/classroom-sheets';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { OFFICE_SHEETS } from './support/office-sheets';
import { RENDER_TIMEOUT_MS } from './support/screen';
import { expectKept, fillIn, SCHOOL } from './support/sending-sheet';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

const SHEETS = [...CLASSROOM_SHEETS, ...OFFICE_SHEETS];
const REASON = 'Klasso est très sollicité en ce moment. Réessayez dans un instant.';

/** What closes a sheet without doing what it is for. */
const CLOSES = ['Fermer', 'Annuler', 'Plus tard'];
const waysOut = (screen: Screen) => CLOSES.flatMap((name) => screen.allByRole('button', name));
const areHeld = (screen: Screen) =>
  waysOut(screen).map(({ props }) => {
    const state = props.accessibilityState as { disabled?: boolean } | undefined;
    return state?.disabled === true;
  });

/** The back button of the phone, over the sheet. */
const goBack = (screen: Screen) => {
  const [sheet] = screen.root.findAll(({ type }) => (type as unknown) === Modal);
  return screen.run((sheet!.props as { onRequestClose: () => void }).onRequestClose);
};

beforeEach(() => {
  itIs('2026-12-24T09:00:00Z');
  jest.replaceProperty(Platform, 'OS', 'android');
});
afterEach(() => {
  queryClient.clear();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const named = SHEETS.map((each) => [each.file, each.send, each] as const);
describe.each(named)('%s: %s', (_file, _send, { sheet, opener, typed = {}, ...each }) => {
  it('stays open until the server has answered, and says why it refused', async () => {
    let answer: (refusal: unknown) => void = () => undefined;
    const calls = fakeSchoolApi({
      ...SCHOOL,
      ...each.reads,
      [each.sent]: () => new Promise((resolve) => (answer = resolve)),
    });
    signIn(each.role ?? 'SCHOOL_ADMIN');
    const onClose = jest.fn();
    const screen = await render(<WithQueries>{sheet(onClose)}</WithQueries>);
    if (opener) await screen.press(opener);
    for (const [name, value] of Object.entries(typed)) await fillIn(screen, name, value);
    await screen.press(each.send);
    expect(calls.map(({ route }) => route)).toContain(each.sent);

    const sending = screen.texts();
    expect(areHeld(screen)).toEqual(waysOut(screen).map(() => true));
    expect(waysOut(screen)).not.toEqual([]);
    await goBack(screen);
    expect(screen.texts()).toEqual(sending);
    expect(onClose).not.toHaveBeenCalled();

    await screen.run(() => answer(refuse(503, { code: 'TEMPORARILY_UNAVAILABLE' })));
    expect(screen.shows(REASON)).toBe(true);
    expect(screen.allByRole('alert')).toHaveLength(1);
    expect(areHeld(screen)).toEqual(waysOut(screen).map(() => false));
    for (const [name, value] of Object.entries(typed)) expectKept(screen, name, value);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('A question that sends something', () => {
  it('stays open until the server has answered, and says why it refused', async () => {
    let fail: (reason: Error) => void = () => undefined;
    const remove = () => new Promise((_done, reject) => (fail = reject));
    const onClose = jest.fn();
    const screen = await render(
      <WithQueries>
        <DeleteDialog
          title="Supprimer « Ligne Nord » ?"
          consequence="Les élèves de cette ligne n'auront plus de bus."
          remove={remove}
          refresh={[]}
          onClose={onClose}
        />
      </WithQueries>,
    );
    await screen.press('Supprimer');

    expect(areHeld(screen)).toEqual([true]);
    await goBack(screen);
    expect(onClose).not.toHaveBeenCalled();

    await screen.run(() => fail(new Error(REASON)));
    expect(screen.shows(`Rien n'est supprimé. ${REASON}`)).toBe(true);
    await goBack(screen);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

/** Tested with the password that it gives only once. */
const GIVEN_ONCE = ['accounts/new-account-sheet.tsx'];

const NOTHING_TO_HOLD = [
  // It only reads.
  'hr/my-payslips.tsx',
  // Closed or not, it says why nobody is signed in on the page underneath.
  'auth/tenant-picker-modal.tsx',
  // It sends nothing: a choice marks the pupil on the roll call underneath, which is saved there.
  'attendance/status-choices.tsx',
];

/** Opened by their own tests: here, each only has to say when its answer is awaited. */
const ABOUT_MONEY = [
  'billing/new-invoice-sheet.tsx',
  'billing/payment-sheet.tsx',
  'students/student-archive.tsx',
];

/** Their answer stays on this page: what follows it says itself how it ended. */
const QUESTIONS_THAT_SEND_NOTHING = [
  'app/(app)/classes/attendance/[id].tsx',
  'grades/mark-sheet.tsx',
  'school-life/group-journal-sheet.tsx',
  'ui/leave-question.tsx',
];

const APP = join(__dirname, '..');
const sources = ['app', 'components'].flatMap((folder) =>
  readdirSync(join(APP, folder), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.tsx') && !name.includes('__tests__'))
    .map((name) => ({
      file: join(folder, name)
        .split(sep)
        .join('/')
        .replace(/^components\//, ''),
      code: readFileSync(join(APP, folder, name), 'utf8'),
    })),
);

describe('A new sheet', () => {
  it('is known here, so that nobody forgets that its answer takes time', () => {
    const found = sources
      .filter(({ code }) => /<(Modal|FormSheet)\b/.test(code))
      .map(({ file }) => file);
    const known = new Set([
      ...SHEETS.map(({ file }) => file),
      ...GIVEN_ONCE,
      ...NOTHING_TO_HOLD,
      ...ABOUT_MONEY,
    ]);

    expect(found.length).toBeGreaterThan(25);
    expect(found.filter((file) => !known.has(file))).toEqual([]);
  });

  it('says when its answer is awaited, if it is about money', () => {
    const silent = sources
      .filter(({ file, code }) => ABOUT_MONEY.includes(file) && !/\bisBusy=/.test(code))
      .map(({ file }) => file);
    expect(silent).toEqual([]);
  });

  it('says when its answer is awaited, if it asks a question', () => {
    const silent = sources.flatMap(({ file, code }) =>
      code
        .split('<ConfirmDialog')
        .slice(1)
        .filter((props) => !/\bloading=/.test(props.slice(0, props.indexOf('/>'))))
        .map(() => file),
    );
    expect(silent.sort()).toEqual(QUESTIONS_THAT_SEND_NOTHING);
  });
});
