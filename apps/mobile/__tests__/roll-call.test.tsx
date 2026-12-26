/** The roll call of a class, as a teacher takes it on a phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { AccessibilityInfo, Platform, Vibration } from 'react-native';

import { ToastProvider } from '@klasso/ui-mobile';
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

/** The same, under what shows the toasts of the app. */
const WITH_TOASTS = (
  <WithQueries>
    <ToastProvider>
      <AttendanceScreen />
    </ToastProvider>
  </WithQueries>
);

/**
 * Saves, then lets a toast come in. The test renderer does not redraw what an animation moves:
 * the screen is drawn again to see where it stands.
 */
async function saveAndSee(screen: Screen): Promise<void> {
  await screen.press("Enregistrer l'appel");
  await screen.wait(200);
  await screen.update(WITH_TOASTS);
}

/** The status of a pupil is a chip, and the chip is a button that says both: « Amine Ayari : Présent ». */
const isChosen = (screen: Screen, name: string) => screen.allByRole('button', name).length === 1;

/** Marks a pupil with any of the four statuses, in the sheet that a touch on their name opens. */
async function mark(screen: Screen, pupil: string, status: string): Promise<void> {
  await screen.press(pupil);
  await screen.press(`${pupil} : ${status}`, 'radio');
}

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
  expect(isChosen(screen, 'Amine Ayari : Présent')).toBe(true);
  expect(isChosen(screen, 'Baya Bouzid : Absent')).toBe(true);
});

it('keeps the marks while the date is being typed, and asks before dropping them', async () => {
  const api = openClass([AMINE, BAYA]);
  const screen = await openScreen();
  await mark(screen, 'Amine Ayari', 'Absent');

  await screen.type('Date', '2026-10-1');
  expect(isChosen(screen, 'Amine Ayari : Absent')).toBe(true);

  await screen.type('Date', '2026-10-14');
  await screen.press('Rester');
  expect(screen.field('Date').props.value).toBe('2026-10-15');
  expect(isChosen(screen, 'Amine Ayari : Absent')).toBe(true);

  await screen.type('Date', '2026-10-14');
  await screen.press('Changer sans enregistrer');
  expect(api.callsTo(SHEET).at(-1)?.query.date).toBe('2026-10-14');
  expect(isChosen(screen, 'Amine Ayari : Présent')).toBe(true);
});

it.each([403, 429, 503])(
  'cannot be filled in when the sheet cannot be loaded (%s), and offers to try again',
  async (status) => {
    let isDown = true;
    openClass([AMINE], { sheet: () => (isDown ? json(status, {}) : undefined) });
    const screen = await openScreen();
    await screen.wait(10_000);

    expect(screen.shows("L'appel de cette classe n'a pas pu être chargé.")).toBe(true);
    expect(screen.allByRole('button', 'Amine Ayari : Présent')).toEqual([]);
    expect(screen.allByRole('button', "Enregistrer l'appel")).toEqual([]);

    isDown = false;
    await screen.press('Réessayer');
    expect(screen.shows('Amine Ayari')).toBe(true);
  },
);

it('says the roll call is not saved when saving fails, and loses nothing', async () => {
  let isDown = true;
  openClass([AMINE, BAYA], {
    save: () => (isDown ? json(503, UNAVAILABLE) : undefined),
  });
  const screen = await openScreen();
  await mark(screen, 'Amine Ayari', 'Absent');

  await screen.press("Enregistrer l'appel");
  expect(screen.shows("L'appel n'est pas enregistré. Klasso est très sollicité")).toBe(true);
  expect(screen.shows('Dernier enregistrement')).toBe(false);
  expect(isChosen(screen, 'Amine Ayari : Absent')).toBe(true);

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

  // One touch on the chip of a pupil who is there says that they are late.
  await screen.press('Baya Bouzid : Présent');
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
  expect(screen.allByRole('button', 'Amine Ayari : Absent')).toEqual([]);
  expect(screen.allByRole('button', 'Amine Ayari')).toEqual([]);
  expect(screen.allByRole('button', 'Baya Bouzid : Présent')).toHaveLength(1);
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
  await mark(screen, 'Amine Ayari', 'Absent');

  await screen.press("Enregistrer l'appel");
  const isBlocked = (name: string) =>
    (screen.byRole('button', name).props.accessibilityState as { disabled?: boolean }).disabled;
  expect(isBlocked('Baya Bouzid : Présent')).toBe(true);
  expect(isBlocked('Baya Bouzid')).toBe(true);

  await screen.run(() => finish());
  expect(api.callsTo(SAVE)).toHaveLength(1);
  expect(isBlocked('Baya Bouzid : Présent')).toBeFalsy();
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
    expect(screen.allByRole('button', 'Amine Ayari : Absent')).toEqual([]);
    expect(screen.allByRole('button', 'Amine Ayari')).toEqual([]);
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

describe('The gesture of the roll call', () => {
  afterEach(() => jest.restoreAllMocks());

  /** As in a browser: the phone moves the toast by itself, out of the sight of a test. */
  function seeToasts() {
    jest.replaceProperty(Platform, 'OS', 'web');
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  }

  it('moves a pupil to the next status at each touch of their chip, and round again', async () => {
    openClass([AMINE, BAYA]);
    const screen = await openScreen();

    for (const [before, after] of [
      ['Présent', 'Retard'],
      ['Retard', 'Absent'],
      ['Absent', 'Excusé'],
      ['Excusé', 'Présent'],
    ]) {
      await screen.press(`Amine Ayari : ${before}`);
      expect(isChosen(screen, `Amine Ayari : ${after}`)).toBe(true);
    }
    expect(isChosen(screen, 'Baya Bouzid : Présent')).toBe(true);
  });

  it('opens the four statuses from the name of a pupil, the one they have chosen', async () => {
    openClass([AMINE, { ...BAYA, status: 'LATE' }]);
    const screen = await openScreen();
    expect(screen.allByRole('radio')).toEqual([]);

    await screen.press('Baya Bouzid');

    const chosen = screen
      .allByRole('radio')
      .map(({ props }) => [
        props.accessibilityLabel,
        (props.accessibilityState as { checked: boolean }).checked,
      ]);
    expect(chosen).toEqual([
      ['Baya Bouzid : Présent', false],
      ['Baya Bouzid : Retard', true],
      ['Baya Bouzid : Absent', false],
      ['Baya Bouzid : Excusé', false],
    ]);

    await screen.press('Baya Bouzid : Excusé', 'radio');
    expect(screen.allByRole('radio')).toEqual([]);
    expect(isChosen(screen, 'Baya Bouzid : Excusé')).toBe(true);
  });

  it('counts the class in one sentence, as it is marked', async () => {
    openClass([AMINE, BAYA, line('s3', 'Chedi', 'Cherif')]);
    const screen = await openScreen();
    expect(screen.shows('3 élèves · 3 présents')).toBe(true);

    await screen.press('Amine Ayari : Présent');
    await mark(screen, 'Baya Bouzid', 'Absent');

    expect(screen.shows('3 élèves · 1 présent, 1 retard, 1 absent')).toBe(true);
    expect(screen.shows('2 modifications ne sont pas enregistrées.')).toBe(true);
  });

  it('says that the roll call is saved, and then offers to correct it', async () => {
    seeToasts();
    openClass([AMINE, BAYA]);
    const screen = await render(WITH_TOASTS);
    await screen.press('Amine Ayari : Présent');

    await saveAndSee(screen);

    expect(screen.shows('Appel enregistré')).toBe(true);
    expect(screen.allByRole('button', "Mettre à jour l'appel")).toHaveLength(1);
    expect(screen.allByRole('button', "Enregistrer l'appel")).toEqual([]);
  });

  it('says nothing of the kind when there was nothing to save', async () => {
    seeToasts();
    const api = openClass([
      { ...AMINE, status: 'PRESENT' },
      { ...BAYA, status: 'ABSENT' },
    ]);
    const screen = await render(WITH_TOASTS);

    await saveAndSee(screen);

    expect(api.callsTo(SAVE)).toEqual([]);
    expect(screen.shows('Appel enregistré')).toBe(false);
  });

  it('does not tick for a roll call that had nothing to save', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const pulse = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    openClass([{ ...AMINE, status: 'PRESENT' }]);
    const screen = await openScreen();

    await screen.press("Enregistrer l'appel");

    expect(pulse).not.toHaveBeenCalled();
  });

  it('says nothing of the kind when the roll call is refused', async () => {
    seeToasts();
    openClass([AMINE], { save: () => json(503, UNAVAILABLE) });
    const screen = await render(WITH_TOASTS);

    await saveAndSee(screen);

    expect(screen.shows('Appel enregistré')).toBe(false);
  });

  it('ticks under the finger when a status changes, and once more when it is saved', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const pulse = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    openClass([AMINE, BAYA]);
    const screen = await openScreen();
    expect(pulse).not.toHaveBeenCalled();

    await screen.press('Amine Ayari : Présent');
    await mark(screen, 'Baya Bouzid', 'Absent');
    await mark(screen, 'Baya Bouzid', 'Absent');
    await screen.press("Enregistrer l'appel");

    // A selection, twice; choosing the status a pupil already has changes nothing; then a success.
    expect(pulse.mock.calls).toEqual([[10], [10], [20]]);
  });
});

describe('A note written under the name of a pupil', () => {
  it('is told to a screen reader by the button of the name, and nothing else is', async () => {
    openClass([{ ...AMINE, status: 'ABSENT', notes: 'certificat médical' }, BAYA]);
    const screen = await openScreen();
    const hintOf = (name: string) =>
      screen.byRole('button', name).props.accessibilityHint as string;

    expect(hintOf('Amine Ayari')).toBe('certificat médical. Ouvre les quatre statuts.');
    expect(hintOf('Baya Bouzid')).toBe('Ouvre les quatre statuts.');
  });

  it('keeps the full stop that it already ends with', async () => {
    openClass([{ ...AMINE, notes: 'Arrivé à 8 h 20.' }]);
    const screen = await openScreen();

    expect(screen.byRole('button', 'Amine Ayari').props.accessibilityHint).toBe(
      'Arrivé à 8 h 20. Ouvre les quatre statuts.',
    );
  });
});

describe('The sheet read again by pulling the list down', () => {
  const pulls = (screen: Screen) =>
    screen.root.findAll(({ props }) => typeof props.onRefresh === 'function');
  /** Whether the list answers to the gesture. A count: a failure does not print the screen. */
  const canBePulled = (screen: Screen) => pulls(screen).length > 0;
  /** Starts the gesture, without waiting for the school to answer. */
  const pullDown = (screen: Screen) =>
    screen.run(() => {
      void (pulls(screen)[0]?.props.onRefresh as () => Promise<void>)();
    });

  it('keeps the marks that are not saved, beside what somebody else recorded', async () => {
    let isRecordedElsewhere = false;
    const api = openClass([AMINE, BAYA], {
      sheet: ({ query }) =>
        isRecordedElsewhere
          ? json(200, {
              classId: 'c1',
              className: 'CP-A',
              date: query.date,
              lastSaved: { at: '2026-10-15T07:05:00.000Z', by: 'Nabil Gharbi' },
              lines: [
                { ...AMINE, status: 'PRESENT' },
                { ...BAYA, status: 'LATE' },
              ],
            })
          : undefined,
    });
    const screen = await openScreen();
    await mark(screen, 'Amine Ayari', 'Absent');

    isRecordedElsewhere = true;
    await pullDown(screen);

    expect(api.callsTo(SHEET)).toHaveLength(2);
    expect(isChosen(screen, 'Amine Ayari : Absent')).toBe(true);
    expect(isChosen(screen, 'Baya Bouzid : Retard')).toBe(true);
    expect(screen.shows("1 modification n'est pas enregistrée.")).toBe(true);
    expect(api.callsTo(SAVE)).toEqual([]);
  });

  it('is not offered while the roll call is being saved', async () => {
    let finish: () => void = () => undefined;
    const api = openClass([AMINE, BAYA]);
    const answer = global.fetch;
    global.fetch = jest.fn(async (...call: Parameters<typeof fetch>) => {
      if (String(call[0]).endsWith('/bulk')) await new Promise<void>((done) => (finish = done));
      return answer(...call);
    }) as typeof fetch;
    const screen = await openScreen();
    await mark(screen, 'Amine Ayari', 'Absent');
    expect(canBePulled(screen)).toBe(true);

    await screen.press("Enregistrer l'appel");
    expect(canBePulled(screen)).toBe(false);

    await screen.run(() => finish());
    expect(canBePulled(screen)).toBe(true);
    // Read once on opening, and once more by the save itself.
    expect(api.callsTo(SHEET)).toHaveLength(2);
    expect(isChosen(screen, 'Amine Ayari : Absent')).toBe(true);
  });

  it('does not bring back the sheet of before a save when its answer comes after it', async () => {
    let deliver: () => void = () => undefined;
    const api = openClass([AMINE, BAYA]);
    const answer = global.fetch;
    let readings = 0;
    global.fetch = jest.fn(async (...call: Parameters<typeof fetch>) => {
      const isReading = String(call[0]).includes('/attendance/sheet');
      if (isReading) readings += 1;
      const isThePull = isReading && readings === 2;
      // Written by the school before the save, and received after it.
      const response = await answer(...call);
      if (isThePull) await new Promise<void>((done) => (deliver = done));
      return response;
    }) as typeof fetch;
    const screen = await openScreen();
    await mark(screen, 'Amine Ayari', 'Absent');

    await pullDown(screen);
    await screen.press("Enregistrer l'appel");
    expect(api.callsTo(SAVE)).toHaveLength(1);
    await screen.run(() => deliver());

    expect(isChosen(screen, 'Amine Ayari : Absent')).toBe(true);
    expect(screen.shows('Dernier enregistrement')).toBe(true);
    expect(screen.shows('modification')).toBe(false);
  });
});
