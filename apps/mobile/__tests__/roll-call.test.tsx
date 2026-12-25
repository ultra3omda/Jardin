/** The roll call of a class, as a teacher takes it on a phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import AttendanceScreen from '@/app/(app)/classes/attendance/[id]';
import { endSession, openSession } from '@/lib/auth/session';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type ApiCall, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import type { AuthUser } from '@/lib/auth/types';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const STAFF: AuthUser = { ...TEACHER, id: 'user-staff', role: 'STAFF' };

const SHEET = 'GET /api/attendance/sheet';
const SAVE = 'POST /api/attendance/bulk';

const UNAVAILABLE = { code: 'TEMPORARILY_UNAVAILABLE' };

/** Half past midnight in Tunis, still the day before in UTC. */
const NOW = Date.parse('2026-10-14T23:30:00.000Z');

type Status = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

interface Line {
  studentId: string;
  firstName: string;
  lastName: string;
  status: Status | null;
  notes: string | null;
  recordedIn: { classId: string; name: string; schoolYear: string } | null;
}

function line(studentId: string, firstName: string, lastName: string, rest: Partial<Line> = {}) {
  return { studentId, firstName, lastName, status: null, notes: null, recordedIn: null, ...rest };
}

const AMINE = line('s1', 'Amine', 'Ayari');
const BAYA = line('s2', 'Baya', 'Bouzid');

type Entry = { studentId: string; status: Status };

/** A class whose sheet remembers what is saved, like the real one. */
function openClass(
  lines: Line[],
  answers: {
    sheet?: (call: ApiCall) => Response | undefined;
    save?: () => Response | undefined;
  } = {},
): FakeApi {
  const days: Record<string, Line[]> = {};
  const linesOf = (day: string) => (days[day] ??= day === '2026-10-15' ? lines : [AMINE, BAYA]);
  let lastSaved: { at: string; by: string } | null = null;
  return installFakeApi({
    [SHEET]: (call) =>
      answers.sheet?.(call) ??
      json(200, {
        classId: 'c1',
        className: 'CP-A',
        date: call.query.date,
        lastSaved,
        lines: linesOf(call.query.date!),
      }),
    [SAVE]: (call) => {
      const refused = answers.save?.();
      if (refused) return refused;
      const { date, entries } = call.body as { date: string; entries: Entry[] };
      const asked = new Map(entries.map((entry) => [entry.studentId, entry.status]));
      days[date] = linesOf(date).map((l) => ({ ...l, status: asked.get(l.studentId) ?? l.status }));
      lastSaved = { at: '2026-10-15T07:12:00.000Z', by: 'Amel Trabelsi' };
      return json(
        200,
        days[date].filter((l) => asked.has(l.studentId)),
      );
    },
  });
}

async function openScreen(): Promise<Screen> {
  return render(
    <WithQueries>
      <AttendanceScreen />
    </WithQueries>,
  );
}

const isChosen = (screen: Screen, name: string) =>
  (screen.byRole('radio', name).props.accessibilityState as { checked: boolean }).checked;

beforeEach(async () => {
  useFakeClock(NOW);
  visit('/classes/attendance/c1', { id: 'c1' });
  await openSession(sessionOf(TEACHER, 'current'));
});

afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

it('opens on the sheet of the class for the day it is at school', async () => {
  const api = openClass([AMINE, { ...BAYA, status: 'ABSENT' }]);

  const screen = await openScreen();

  expect(api.callsTo(SHEET)[0]?.query).toEqual({ classId: 'c1', date: '2026-10-15' });
  expect(isChosen(screen, 'Ayari Amine : Présent')).toBe(true);
  expect(isChosen(screen, 'Bouzid Baya : Absent')).toBe(true);
});

it('keeps the marks while the date is being typed, and asks before dropping them', async () => {
  const api = openClass([AMINE, BAYA]);
  const screen = await openScreen();
  await screen.press('Ayari Amine : Absent', 'radio');

  await screen.type('Date', '2026-10-1');
  expect(isChosen(screen, 'Ayari Amine : Absent')).toBe(true);

  await screen.type('Date', '2026-10-14');
  await screen.press('Rester');
  expect(screen.field('Date').props.value).toBe('2026-10-15');
  expect(isChosen(screen, 'Ayari Amine : Absent')).toBe(true);

  await screen.type('Date', '2026-10-14');
  await screen.press('Changer sans enregistrer');
  expect(api.callsTo(SHEET).at(-1)?.query.date).toBe('2026-10-14');
  expect(isChosen(screen, 'Ayari Amine : Présent')).toBe(true);
});

it.each([403, 429, 503])(
  'cannot be filled in when the sheet cannot be loaded (%s), and offers to try again',
  async (status) => {
    let isDown = true;
    openClass([AMINE], { sheet: () => (isDown ? json(status, {}) : undefined) });
    const screen = await openScreen();
    await screen.wait(10_000);

    expect(screen.shows("L'appel de cette classe n'a pas pu être chargé.")).toBe(true);
    expect(screen.allByRole('radio')).toEqual([]);
    expect(screen.allByRole('button', "Enregistrer l'appel")).toEqual([]);

    isDown = false;
    await screen.press('Réessayer');
    expect(screen.shows('Ayari Amine')).toBe(true);
  },
);

it('says the roll call is not saved when saving fails, and loses nothing', async () => {
  let isDown = true;
  openClass([AMINE, BAYA], {
    save: () => (isDown ? json(503, UNAVAILABLE) : undefined),
  });
  const screen = await openScreen();
  await screen.press('Ayari Amine : Absent', 'radio');

  await screen.press("Enregistrer l'appel");
  expect(screen.shows("L'appel n'est pas enregistré. Klasso est très sollicité")).toBe(true);
  expect(screen.shows('Dernier enregistrement')).toBe(false);
  expect(isChosen(screen, 'Ayari Amine : Absent')).toBe(true);

  isDown = false;
  await screen.press("Enregistrer l'appel");
  expect(screen.shows('Dernier enregistrement')).toBe(true);
  expect(screen.shows("n'est pas enregistré")).toBe(false);
});

it('sends the changed lines and those nobody has recorded, and leaves the notes alone', async () => {
  const api = openClass([
    { ...AMINE, status: 'ABSENT', notes: 'certificat médical' },
    { ...BAYA, status: 'PRESENT' },
    line('s3', 'Chedi', 'Cherif'),
  ]);
  const screen = await openScreen();
  expect(screen.shows('certificat médical')).toBe(true);

  await screen.press('Bouzid Baya : Retard', 'radio');
  await screen.press("Enregistrer l'appel");

  expect(api.callsTo(SAVE).map((call) => call.body)).toEqual([
    {
      classId: 'c1',
      date: '2026-10-15',
      entries: [
        { studentId: 's2', status: 'LATE' },
        { studentId: 's3', status: 'PRESENT' },
      ],
    },
  ]);
});

it('shows a pupil already recorded in another class, without letting it be changed', async () => {
  const recordedIn = { classId: 'c2', name: 'CP-B', schoolYear: '2026-2027' };
  openClass([{ ...AMINE, status: 'ABSENT', recordedIn }, BAYA]);

  const screen = await openScreen();

  expect(screen.shows('Absent, pointé en CP-B (2026-2027)')).toBe(true);
  expect(screen.allByRole('radio', 'Ayari Amine : Présent')).toEqual([]);
  expect(screen.allByRole('radio', 'Bouzid Baya : Présent')).toHaveLength(1);
});

it('takes no mark while it is being saved: it would be lost', async () => {
  let finish: () => void = () => undefined;
  const api = openClass([AMINE, BAYA]);
  const answer = global.fetch;
  global.fetch = jest.fn(async (...call: Parameters<typeof fetch>) => {
    const isSave = String(call[0]).endsWith('/bulk');
    if (isSave) await new Promise<void>((resolve) => (finish = resolve));
    return answer(...call);
  }) as typeof fetch;
  const screen = await openScreen();
  await screen.press('Ayari Amine : Absent', 'radio');

  await screen.press("Enregistrer l'appel");
  const isBlocked = (name: string) =>
    (screen.byRole('radio', name).props.accessibilityState as { disabled?: boolean }).disabled;
  expect(isBlocked('Bouzid Baya : Absent')).toBe(true);

  await screen.run(() => finish());
  expect(api.callsTo(SAVE)).toHaveLength(1);
  expect(isBlocked('Bouzid Baya : Absent')).toBeFalsy();
});

it('has no day to come: nobody can be there before the day itself', async () => {
  const api = openClass([AMINE, BAYA]);
  const screen = await openScreen();

  await screen.press('Jour suivant');
  await screen.type('Date', '2026-10-16');

  expect(screen.shows("Ce jour n'est pas encore arrivé")).toBe(true);
  expect(api.callsTo(SHEET).map(({ query }) => query.date)).toEqual(['2026-10-15']);

  await screen.press('Jour précédent');
  expect(screen.shows("Ce jour n'est pas encore arrivé")).toBe(false);
  await screen.press('Jour suivant');
  expect(screen.field('Date').props.value).toBe('2026-10-15');
});

describe('To the staff, who may read it and not take it', () => {
  beforeEach(() => openSession(sessionOf(STAFF, 'current')));

  it('shows what is recorded, with nothing to mark and nothing to save', async () => {
    const recordedIn = { classId: 'c2', name: 'CP-B', schoolYear: '2026-2027' };
    openClass([
      { ...AMINE, status: 'ABSENT', notes: 'certificat médical' },
      BAYA,
      { ...line('s3', 'Chedi', 'Cherif'), status: 'LATE', recordedIn },
    ]);

    const screen = await openScreen();

    expect(screen.allByRole('radio')).toEqual([]);
    expect(screen.allByRole('button', "Enregistrer l'appel")).toEqual([]);
    expect(screen.shows('Absent')).toBe(true);
    expect(screen.shows('certificat médical')).toBe(true);
    expect(screen.shows('Pas encore pointé')).toBe(true);
    expect(screen.shows('Retard, pointé en CP-B (2026-2027)')).toBe(true);
  });

  it('counts nobody as present before somebody has said so', async () => {
    openClass([AMINE, { ...BAYA, status: 'PRESENT' }]);

    const screen = await openScreen();

    expect(screen.shows('2 élèves · 1 présent')).toBe(true);
  });
});

it('goes one day back without typing a date', async () => {
  const api = openClass([AMINE, BAYA]);
  const screen = await openScreen();

  await screen.press('Jour précédent');

  expect(api.callsTo(SHEET).at(-1)?.query.date).toBe('2026-10-14');
  expect(screen.field('Date').props.value).toBe('2026-10-14');
});
