/** The first screen of a parent on the phone: the day of their child, then what they have to do. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { router } from 'expo-router';

import DashboardScreen from '@/app/(app)/dashboard';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { AuthTenant } from '@/lib/auth/types';
import { familyShortcuts } from '@/lib/family-shortcuts';
import i18n from '@/lib/i18n';
import { formatAmount } from '@/lib/school/money';

import { overviewOf } from './support/dashboard-answer';
import { fakeSchoolApi, refuse, signIn, type ApiCall } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const OVERVIEW = 'GET /api/dashboard/overview';
const CHILDREN = 'GET /api/students/my-children';
const GRADES = 'GET /api/evaluations/my-grades';
const JOURNAL = 'GET /api/journal';

const NURSERY: Partial<AuthTenant> = { type: 'KINDERGARTEN' };
const MIXED: Partial<AuthTenant> = { type: 'MIXED' };

const child = (id: string, firstName: string, className: string | null) => ({
  id,
  firstName,
  lastName: 'Ben Ali',
  classId: className && `class-${className}`,
  className,
  classLevel: null,
  photoUrl: null,
});
const LINA = child('lina', 'Lina', 'CP-A');
const ADAM = child('adam', 'Adam', null);

const gradesOf = (studentId: string, childName: string, average: number | null) => ({
  studentId,
  childName,
  className: 'CP-A',
  period: { id: 't1', name: 'Trimestre 1', schoolYear: '2026-2027' },
  subjects: [],
  average,
});

const entryOf = (studentId: string, studentName: string, date = '2026-12-23') => ({
  id: `entry-${studentId}-${date}`,
  studentId,
  studentName,
  date,
  meals: 'Tout mangé',
  nap: 'Une heure',
  mood: 'HAPPY',
  bathroom: null,
  activitiesNote: null,
  generalNote: 'Une belle journée.',
  photoUrl: null,
  authorId: 'educator',
  createdAt: `${date}T10:00:00.000Z`,
  updatedAt: `${date}T10:00:00.000Z`,
});

/** As the API filters it. */
function journalOf(entries: ReturnType<typeof entryOf>[]) {
  return ({ searchParams }: URL) => {
    const [date, studentId] = [searchParams.get('date'), searchParams.get('studentId')];
    const pageSize = Number(searchParams.get('pageSize') ?? 500);
    const items = entries.filter(
      (entry) => (!date || entry.date === date) && (!studentId || entry.studentId === studentId),
    );
    return { items: items.slice(0, pageSize), total: items.length, page: 1, pageSize };
  };
}

type Routes = Parameters<typeof fakeSchoolApi>[0];

let calls: ApiCall[];

afterEach(async () => {
  await close();
  jest.mocked(router.push).mockClear();
});

async function openFor(
  known: Partial<DashboardOverview>,
  { school = {}, routes = {} }: { school?: Partial<AuthTenant>; routes?: Routes } = {},
) {
  calls = fakeSchoolApi({
    [OVERVIEW]: () => overviewOf({ totalStudents: 2, ...known }),
    [CHILDREN]: () => [LINA, ADAM],
    [GRADES]: () => [],
    [JOURNAL]: journalOf([]),
    ...routes,
  });
  signIn('PARENT', school);
  await open(<DashboardScreen />);
}

const requested = (route: string) => calls.filter((call) => call.route === route);

it('opens on the news of the child, and tells the amount after it', async () => {
  await openFor({ pendingPayments: 2, amountDue: 350.5, overduePayments: 1, overdueAmount: 100 });

  const read = texts();
  expect(read.indexOf('Lina Ben Ali')).toBeGreaterThan(-1);
  expect(read.indexOf('Lina Ben Ali')).toBeLessThan(read.indexOf(formatAmount(350.5)));
  expect(read.indexOf('Lina Ben Ali')).toBeLessThan(read.indexOf('À faire'));
});

describe('what is left to pay', () => {
  it('is said to the millime, with what is late, and leads to the invoices', async () => {
    await openFor({ pendingPayments: 2, amountDue: 350.5, overduePayments: 1, overdueAmount: 100 });

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Reste à payer',
        formatAmount(350.5),
        '2 factures à régler',
        '1 facture en retard',
      ]),
    );

    await press('Voir les factures');
    expect(router.push).toHaveBeenCalledWith('/(app)/parent/payments', expect.anything());
  });

  it('does not speak of being late when nothing is', async () => {
    await openFor({ pendingPayments: 1, amountDue: 120, overduePayments: 0, overdueAmount: 0 });

    expect(texts()).toContain('1 facture à régler');
    expect(texts().filter((text) => text.includes('en retard'))).toEqual([]);
  });

  it('takes no room when everything is paid', async () => {
    await openFor({ pendingPayments: 0, amountDue: 0, overduePayments: 0, overdueAmount: 0 });

    expect(texts()).not.toContain('Reste à payer');
  });
});

describe('the children of a primary school', () => {
  it('come with their class and their average, matched by who they are', async () => {
    await openFor(
      {},
      {
        routes: {
          [GRADES]: () => [
            gradesOf('adam', 'Adam', null),
            gradesOf('lina', 'BEN ALI Lina', 13.456),
          ],
        },
      },
    );

    expect(texts()).toEqual(expect.arrayContaining(['Lina Ben Ali', 'CP-A', 'Moyenne : 13,46/20']));
    expect(texts()).not.toContain('Adam Ben Ali');

    await press('Adam');

    expect(texts()).toEqual(expect.arrayContaining(['Adam Ben Ali', 'Sans classe']));
    expect(texts().filter((text) => text.startsWith('Moyenne'))).toEqual([]);
  });

  it('stay when only their averages cannot be read, and it is said', async () => {
    let isDown = true;
    await openFor(
      {},
      {
        routes: {
          [GRADES]: () => (isDown ? refuse(500) : [gradesOf('lina', 'Lina Ben Ali', 12)]),
        },
      },
    );

    expect(texts()).toEqual(
      expect.arrayContaining(['Lina Ben Ali', 'Impossible de charger les moyennes.']),
    );

    isDown = false;
    await press('Réessayer');

    expect(texts()).toContain('Moyenne : 12,00/20');
  });

  it('come with the last lines of their journal, asked for alone', async () => {
    const sizes: (string | null)[] = [];
    const journal = journalOf([
      entryOf('lina', 'Lina Ben Ali'),
      entryOf('lina', 'Lina Ben Ali', '2026-12-22'),
      entryOf('lina', 'Lina Ben Ali', '2026-12-21'),
      entryOf('lina', 'Lina Ben Ali', '2026-12-18'),
    ]);
    await openFor(
      {},
      {
        routes: {
          [JOURNAL]: (url) => {
            sizes.push(url.searchParams.get('pageSize'));
            return journal(url);
          },
        },
      },
    );

    expect(sizes).toEqual(['3']);
    expect(texts()).toEqual(expect.arrayContaining(['23/12/2026', '22/12/2026', '21/12/2026']));

    await press('Voir le journal');
    expect(router.push).toHaveBeenCalledWith('/(app)/life', expect.anything());
  });
});

describe('the children of a nursery', () => {
  const day = (entries: ReturnType<typeof entryOf>[]) => ({
    school: NURSERY,
    routes: { [JOURNAL]: journalOf(entries) },
  });

  it('come with their day, or with the reason why it is not told yet', async () => {
    await openFor(
      {},
      day([entryOf('lina', 'Lina Ben Ali'), entryOf('adam', 'Adam Ben Ali', '2026-12-22')]),
    );

    expect(texts()).toEqual(
      expect.arrayContaining(['Lina Ben Ali', 'A tout mangé', 'Joyeux', 'Une belle journée.']),
    );
    expect(texts().filter((text) => /\p{Extended_Pictographic}/u.test(text))).toEqual([]);

    await press('Adam');

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Adam Ben Ali',
        "Le journal d'aujourd'hui n'est pas encore écrit.",
        "L'équipe le remplit en fin de journée.",
      ]),
    );
    expect(texts()).not.toContain('A tout mangé');
  });

  it('opens on the absence of a child who did not come, and offers to tell the school', async () => {
    await openFor(
      {
        totalStudents: 1,
        attendanceTaken: true,
        presentToday: 0,
        todayAttendance: { present: 0, absent: 1, late: 0, excused: 0 },
      },
      { school: NURSERY, routes: { [CHILDREN]: () => [LINA] } },
    );

    expect(texts()).toContain("Absent aujourd'hui");
    expect(texts()).not.toContain("Le journal d'aujourd'hui n'est pas encore écrit.");

    await press("Prévenir l'école");
    expect(router.push).toHaveBeenCalledWith('/(app)/messages/new', expect.anything());
  });

  it('does not wait for the journal of a child who is excused, nor asks to tell the school', async () => {
    await openFor(
      {
        totalStudents: 1,
        attendanceTaken: true,
        presentToday: 0,
        todayAttendance: { present: 0, absent: 0, late: 0, excused: 1 },
      },
      { school: NURSERY, routes: { [CHILDREN]: () => [LINA] } },
    );

    expect(texts()).toContain('Excusé');
    expect(texts()).not.toContain("Le journal d'aujourd'hui n'est pas encore écrit.");
    expect(buttonNames()).not.toContain("Prévenir l'école");
  });

  it('has no choice of child to make with an only child', async () => {
    await openFor({ totalStudents: 1 }, { school: NURSERY, routes: { [CHILDREN]: () => [LINA] } });

    expect(buttonNames()).not.toContain('Lina');
  });

  it('are not read as absent before the register is called', async () => {
    await openFor({}, day([]));

    expect(texts()).toContain('Appel non fait');
  });

  it('are counted once the register is called', async () => {
    await openFor(
      {
        attendanceTaken: true,
        presentToday: 1,
        todayAttendance: { present: 1, absent: 1, late: 0, excused: 0 },
        activitiesToday: 1,
      },
      day([]),
    );

    expect(texts()).toContain('1 sur 2 enfants présents');
  });

  it('says in a word how an only child is marked', async () => {
    await openFor(
      {
        totalStudents: 1,
        attendanceTaken: true,
        presentToday: 1,
        todayAttendance: { present: 0, absent: 0, late: 1, excused: 0 },
      },
      { school: NURSERY, routes: { [CHILDREN]: () => [LINA] } },
    );

    expect(texts()).toContain('Retard');
    expect(texts()).not.toContain('Appel non fait');
  });

  it('are never spoken of as pupils who have marks', async () => {
    await openFor({}, day([]));

    expect(requested(GRADES)).toEqual([]);
    expect(texts().filter((text) => /moyenne|notes|devoirs|classe/i.test(text))).toEqual([]);
  });

  it('keep their block when their journal cannot be read', async () => {
    await openFor(
      {},
      {
        school: NURSERY,
        routes: { [CHILDREN]: () => [LINA], [JOURNAL]: () => refuse(500) },
      },
    );

    expect(texts()).toEqual(
      expect.arrayContaining(['Lina Ben Ali', 'Impossible de charger le journal.']),
    );
    expect(buttonNames()).toContain('Réessayer');
  });
});

describe('the ways to the other screens', () => {
  it.each([
    ['a primary school', { type: 'PRIMARY_SCHOOL' } as const],
    ['a nursery', NURSERY],
    ['a mixed school', MIXED],
  ])('are those of %s, the most useful first', async (_, school) => {
    await openFor({}, { school });

    const labels = familyShortcuts(school.type ?? 'PRIMARY_SCHOOL').map(({ label }) =>
      i18n.t(label),
    );
    expect(buttonNames().filter((name) => labels.includes(name))).toEqual(labels);
  });
});

it('asks the parent of nobody to have their child linked', async () => {
  await openFor({ totalStudents: 0 }, { routes: { [CHILDREN]: () => [] } });

  expect(texts()).toEqual(
    expect.arrayContaining([
      'Aucun enfant rattaché à votre compte',
      "L'établissement peut rattacher votre enfant à votre compte.",
    ]),
  );
});

it('says that nothing could be read, never that there is no child', async () => {
  let isDown = true;
  const whenUp = (answer: unknown) => () => (isDown ? refuse(503) : answer);
  await openFor(
    {},
    {
      routes: {
        [OVERVIEW]: whenUp(overviewOf({ totalStudents: 1 })),
        [CHILDREN]: whenUp([LINA]),
      },
    },
  );

  expect(texts()).toContain(
    'Impossible de charger votre tableau de bord. Vérifiez votre connexion, puis réessayez.',
  );
  expect(texts().filter((text) => text.startsWith('Aucun enfant'))).toEqual([]);
  expect(buttonNames()).toEqual(expect.arrayContaining(['Réessayer', 'Messages']));

  isDown = false;
  await press('Réessayer');

  expect(texts()).toContain('Lina Ben Ali');
});

it('ends with the announcements of the school', async () => {
  await openFor({ announcements: [{ title: 'Sortie au musée', date: '21/12/2026' }] });

  expect(texts()).toEqual(expect.arrayContaining(['Annonces', 'Sortie au musée']));
});
