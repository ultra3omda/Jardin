/** The averages on the phone, and the term they are from: for parents, teachers and the direction. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import PedagogyScreen from '@/app/(app)/pedagogy/index';
import type { AdminClassPerf, ChildGrades, ClassEvalStats } from '@/lib/api/evaluations';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthUser } from '@/lib/auth/types';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type ApiCall } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const MY_GRADES = 'GET /api/evaluations/my-grades';
const MY_CLASSES = 'GET /api/evaluations/my-classes';
const ALL_CLASSES = 'GET /api/evaluations/admin-perf';
const DIRECTION: AuthUser = { ...TEACHER, id: 'user-direction', role: 'SCHOOL_ADMIN' };

const T1 = { id: 't1', name: 'Trimestre 1', schoolYear: '2026-2027' };
const T2 = { id: 't2', name: 'Trimestre 2', schoolYear: '2026-2027' };
const TERMS = [
  { ...T1, startDate: '2026-09-15T00:00:00.000Z', endDate: '2026-12-05T00:00:00.000Z' },
  { ...T2, startDate: '2026-12-06T00:00:00.000Z', endDate: '2027-03-15T00:00:00.000Z' },
  {
    id: 't3',
    name: 'Trimestre 3',
    schoolYear: '2026-2027',
    startDate: '2027-03-16T00:00:00.000Z',
    endDate: '2027-06-30T00:00:00.000Z',
  },
].map((term) => ({ ...term, isClosed: false }));

const LINA: ChildGrades = {
  studentId: 'lina',
  childName: 'Lina Ben Ali',
  className: 'CP-A',
  period: T2,
  subjects: [
    { subjectId: 'm', subjectName: 'Calcul', grade: 16, outOf: 20, coefficient: 4 },
    { subjectId: 'd', subjectName: 'Dessin', grade: 6.5, outOf: 20, coefficient: 1 },
    { subjectId: 'f', subjectName: 'Français', grade: null, outOf: 20, coefficient: 2.5 },
  ],
  average: 14.1,
};

function openHome(user: AuthUser, routes: Record<string, (call: ApiCall) => Response>) {
  const api = installFakeApi({
    'GET /api/grade-periods': () => json(200, { items: TERMS, total: TERMS.length }),
    ...routes,
  });
  const open = async () => {
    await openSession(sessionOf(user, 'current'));
    return render(
      <WithQueries>
        <PedagogyScreen />
      </WithQueries>,
    );
  };
  return { api, open };
}

beforeEach(() => {
  useFakeClock(new Date('2026-12-10T09:00:00Z').getTime());
  visit('/pedagogy');
});
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe('a parent', () => {
  it('reads which term the averages are from, and how much each subject counts', async () => {
    const screen = await openHome(PARENT, { [MY_GRADES]: () => json(200, [LINA]) }).open();

    expect(screen.texts()).toEqual(
      expect.arrayContaining(['Lina Ben Ali', 'Moyenne générale', '14,10/20', '16,00/20']),
    );
    expect(screen.shows('CP-A · Trimestre 2 2026-2027')).toBe(true);
    for (const text of ['coef. 4', 'coef. 1', 'coef. 2,5', '6,50/20', 'En cours']) {
      expect(screen.shows(text)).toBe(true);
    }
  });

  it('can go back to a term that is over, not to one that has not begun', async () => {
    const { api, open } = openHome(PARENT, {
      [MY_GRADES]: ({ query }) =>
        json(200, [{ ...LINA, period: query.gradePeriodId === 't1' ? T1 : T2 }]),
    });
    const screen = await open();

    await screen.press('Période. Trimestre 2');
    expect(screen.allByRole('radio', 'Trimestre 3')).toHaveLength(0);
    await screen.press('Trimestre 1', 'radio');

    expect(api.callsTo(MY_GRADES).map(({ query }) => query)).toEqual([{}, { gradePeriodId: 't1' }]);
    expect(screen.shows('CP-A · Trimestre 1 2026-2027')).toBe(true);
  });

  it.each<[string, ChildGrades[], string]>([
    [
      'no mark in the term yet',
      [{ ...LINA, subjects: [], average: null }],
      'Aucune note dans cette période.',
    ],
    [
      'no term yet',
      [{ ...LINA, subjects: [], average: null, period: null }],
      "L'établissement n'a pas encore créé les périodes de l'année.",
    ],
    ['no child linked to the account', [], 'Aucun enfant rattaché à votre compte'],
  ])('is told that there is %s', async (_, children, message) => {
    const screen = await openHome(PARENT, { [MY_GRADES]: () => json(200, children) }).open();

    expect(screen.shows(message)).toBe(true);
    expect(screen.shows('Moyenne générale')).toBe(false);
  });

  it('is told when the marks could not be loaded, and can try again', async () => {
    let isDown = true;
    const { open } = openHome(PARENT, {
      [MY_GRADES]: () => (isDown ? json(429, {}) : json(200, [LINA])),
    });
    const screen = await open();
    expect(screen.shows('Impossible de charger les notes.')).toBe(true);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.shows('Lina Ben Ali')).toBe(true);
  });
});

describe('a teacher', () => {
  const FRENCH: ClassEvalStats = {
    classId: 'c1',
    className: 'CP-A',
    subjectName: 'Français',
    period: T2,
    average: 13.5,
    studentCount: 24,
    doneCount: 12,
  };

  it('reads the term whose marks they have to enter, for each subject of a class', async () => {
    const drawing = { ...FRENCH, subjectName: 'Dessin', average: null, doneCount: 0 };
    const { open } = openHome(TEACHER, { [MY_CLASSES]: () => json(200, [FRENCH, drawing]) });
    const screen = await open();

    expect(screen.shows('Mes classes · Trimestre 2')).toBe(true);
    for (const text of ['Français · 24 élèves', '12/24 (50 %)', '13,50/20', '0/24 (0 %)']) {
      expect(screen.shows(text)).toBe(true);
    }
  });

  it('is told what a list without any class means', async () => {
    const screen = await openHome(TEACHER, { [MY_CLASSES]: () => json(200, []) }).open();

    expect(screen.shows('Aucune classe')).toBe(true);
    expect(screen.shows('dès que la direction vous en confie une')).toBe(true);
  });
});

describe('the direction', () => {
  const CP: AdminClassPerf = {
    classId: 'c1',
    className: 'CP-A',
    period: T2,
    overall: 14.25,
    topSubject: 'Calcul 16,20',
    studentCount: 24,
  };

  it('reads the term its classes are compared on', async () => {
    const without = { ...CP, classId: 'c2', className: 'CP-B', overall: null, topSubject: '' };
    const { open } = openHome(DIRECTION, { [ALL_CLASSES]: () => json(200, [CP, without]) });
    const screen = await open();

    expect(screen.shows('Performance par classe · Trimestre 2')).toBe(true);
    expect(screen.texts()).toEqual(expect.arrayContaining(['CP-A', '14,25/20', 'CP-B', '—']));
    expect(screen.shows('Meilleure : Calcul 16,20')).toBe(true);
  });

  it('is told when the classes could not be loaded, and can try again', async () => {
    let isDown = true;
    const { open } = openHome(DIRECTION, {
      [ALL_CLASSES]: () => (isDown ? json(429, {}) : json(200, [CP])),
    });
    const screen = await open();
    expect(screen.shows('Impossible de charger les classes.')).toBe(true);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.shows('CP-A')).toBe(true);
  });
});
