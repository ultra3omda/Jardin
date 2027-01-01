/**
 * The first screen of the team of a school on the phone. The direction: what waits for it, then
 * true figures. A teacher: their classes of the day. The staff: the figures of their work.
 */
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
import type { AuthTenant, UserRole } from '@/lib/auth/types';

import { overviewOf, REGISTER_CALLED } from './support/dashboard-answer';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const OVERVIEW = 'GET /api/dashboard/overview';
const NURSERY: Partial<AuthTenant> = { type: 'KINDERGARTEN' };
const MIXED: Partial<AuthTenant> = { type: 'MIXED' };

afterEach(async () => {
  await close();
  jest.mocked(router.push).mockClear();
});

async function openFor(
  role: UserRole,
  known: Partial<DashboardOverview>,
  school: Partial<AuthTenant> = {},
) {
  fakeSchoolApi({ [OVERVIEW]: () => overviewOf(known) });
  signIn(role, school);
  await open(<DashboardScreen />);
}

const said = () => buttonNames().map((name) => name.replace(/\s/g, ' '));

/** What a line of « À traiter » or « À faire » ends with: what pressing it does. */
const VERB = /, (Voir|Saisir les notes)$/;

/** The lines of what waits for somebody, as a screen reader says them. */
const waiting = () => said().filter((name) => VERB.test(name));

/** The cards of figures, as a screen reader says them. */
const cards = () => said().filter((name) => name.includes(' : ') && !VERB.test(name));

const plain = () => texts().map((text) => text.replace(/\s/g, ' '));

describe('the direction of a primary school', () => {
  it('reads the school in four cards, each with what it is about', async () => {
    await openFor('SCHOOL_ADMIN', {
      ...REGISTER_CALLED,
      overduePayments: 3,
      overdueAmount: 450.5,
      averageGrade: 13.456,
      averageTerm: 'Trimestre 1',
    });

    expect(cards()).toEqual([
      'Élèves : 60, 3 classes',
      "Présence aujourd'hui : 93 %, Appel fait dans 2 classes sur 3",
      'Factures en retard : 3, 450,500 TND à recouvrer',
      'Moyenne générale : 13,46, Trimestre 1',
    ]);
  });

  it('is told why a figure is not known, and never reads a dash', async () => {
    await openFor('SCHOOL_ADMIN', { totalStudents: 60, classesCount: 3, overduePayments: 0 });

    expect(cards()).toEqual([
      'Élèves : 60, 3 classes',
      "Présence aujourd'hui : Appel non fait",
      'Factures en retard : 0, Aucune facture en retard',
      'Moyenne générale : Aucune période en cours',
    ]);
    expect(texts().filter((text) => text.includes('—'))).toEqual([]);
  });

  it('is told that the classes of the year are still to be made', async () => {
    await openFor('SCHOOL_ADMIN', { today: '2026-09-02', totalStudents: 60, classesCount: 0 });

    expect(cards()).toContain('Élèves : 60, Pas de classe en 2026-2027');
  });

  it.each([
    ['Élèves', '/(app)/students', false],
    ['Présence', '/(app)/classes', false],
    ['Factures en retard', '/(app)/manage/finance', true],
    ['Moyenne générale', '/(app)/pedagogy', false],
  ])('opens the list behind « %s »', async (card, screen, withAnchor) => {
    await openFor('SCHOOL_ADMIN', REGISTER_CALLED);

    await press(card);

    expect(router.push).toHaveBeenCalledWith(screen, { withAnchor });
  });

  it('sees who is missing', async () => {
    await openFor('SCHOOL_ADMIN', REGISTER_CALLED);

    expect(plain()).toEqual(
      expect.arrayContaining([
        'Présents : 36',
        'Absents : 2',
        'Lina Ben Ali',
        'Sami Gharbi',
        'Retard',
      ]),
    );
  });

  it('is told how many more are missing than those who are named', async () => {
    const todayAttendance = { present: 30, absent: 5, late: 1, excused: 1 };
    await openFor('SCHOOL_ADMIN', { ...REGISTER_CALLED, todayAttendance });

    expect(texts()).toContain('Et 3 autres élèves.');
  });

  it('is told that nobody called the register, rather than that nobody came', async () => {
    await openFor('SCHOOL_ADMIN', { totalStudents: 60, classesCount: 3 });

    expect(texts()).toContain("L'appel n'est pas encore fait aujourd'hui.");
    expect(plain().filter((text) => text.startsWith('Présents'))).toEqual([]);
  });
});

describe('a school with nursery classes', () => {
  const DAY = { ...REGISTER_CALLED, journalToday: 14, activitiesToday: 2 };

  it('shows the direction of a nursery its children, its journal and its activities', async () => {
    await openFor('SCHOOL_ADMIN', DAY, NURSERY);

    expect(cards()).toEqual([
      'Enfants : 60, 3 groupes',
      'Enfants présents : 37, sur 60 enfants',
      'Journaux remplis : 14, sur 60 enfants',
      'Activités du jour : 2',
    ]);
  });

  it('opens the journal and the register from their cards', async () => {
    await openFor('SCHOOL_ADMIN', DAY, NURSERY);

    await press('Journaux remplis');
    await press('Enfants présents');

    expect(jest.mocked(router.push).mock.calls.map(([screen]) => screen)).toEqual([
      '/(app)/life',
      '/(app)/classes',
    ]);
  });

  it('adds the journal to the figures of a mixed school', async () => {
    await openFor('SCHOOL_ADMIN', DAY, MIXED);

    expect(cards()).toHaveLength(5);
    expect(cards().at(-1)).toBe('Journaux remplis : 14, sur 60 élèves');
  });
});

describe('a teacher', () => {
  const CLASSES = 'GET /api/classes';
  const SHEET = 'GET /api/attendance/sheet';
  const JOURNAL = 'GET /api/journal';
  const CP = { id: 'cp', name: 'CP-A', level: 'CP', schoolYear: '2026-2027', studentCount: 24 };
  const CE = { id: 'ce', name: 'CE1-B', level: 'CE1', schoolYear: '2026-2027', studentCount: 22 };
  const line = (studentId: string, status: string | null) => ({
    studentId,
    firstName: 'Prénom',
    lastName: studentId,
    status,
    notes: null,
    recordedIn: null,
  });
  const sheetOf = (lines: Record<string, (string | null)[]>) => (url: URL) => {
    const classId = url.searchParams.get('classId') ?? '';
    return {
      classId,
      className: classId,
      date: url.searchParams.get('date'),
      lastSaved: null,
      lines: (lines[classId] ?? []).map((status, index) => line(`${classId}-${index}`, status)),
    };
  };

  async function openWith(
    routes: Parameters<typeof fakeSchoolApi>[0],
    known: Partial<DashboardOverview> = {},
    school: Partial<AuthTenant> = {},
  ) {
    const calls = fakeSchoolApi({
      [OVERVIEW]: () => overviewOf({ today: '2026-12-23', ...known }),
      [CLASSES]: () => ({ items: [CP, CE], total: 2 }),
      ...routes,
    });
    signIn('TEACHER', school);
    await open(<DashboardScreen />);
    return calls;
  }

  it('reads their classes of the day, each with where it stands and its one button', async () => {
    const calls = await openWith({
      [SHEET]: sheetOf({ cp: [null, null], ce: ['PRESENT', 'ABSENT'] }),
    });

    expect(texts()).toEqual(
      expect.arrayContaining([
        "Mes classes aujourd'hui",
        'CP-A',
        '24 élèves',
        'Appel à faire',
        'CE1-B',
        'Appel fait',
      ]),
    );
    expect(said()).toEqual(
      expect.arrayContaining(["Faire l'appel de CP-A", "Voir l'appel de CE1-B"]),
    );
    expect(calls.filter(({ route }) => route === JOURNAL)).toEqual([]);
  });

  it('opens the roll call in one press', async () => {
    await openWith({ [SHEET]: sheetOf({ cp: [null], ce: [null] }) });

    await press("Faire l'appel de CP-A");

    expect(router.push).toHaveBeenCalledWith('/(app)/classes/attendance/cp', {
      withAnchor: true,
    });
  });

  it('keeps the button of the roll call when the register cannot be read', async () => {
    await openWith({ [SHEET]: () => refuse(500) });

    expect(said()).toEqual(
      expect.arrayContaining(["Faire l'appel de CP-A", "Faire l'appel de CE1-B"]),
    );
    expect(texts().filter((text) => /^Appel/.test(text))).toEqual([]);
  });

  it('is told that no class is theirs, and whom to ask', async () => {
    await openWith({ [CLASSES]: () => ({ items: [], total: 0 }) });

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Aucune classe assignée.',
        'Demandez à la direction de vous en confier une.',
      ]),
    );
  });

  it('is told that their classes could not be read, and reads them again on demand', async () => {
    let isDown = true;
    await openWith({
      [CLASSES]: () => (isDown ? refuse(500) : { items: [CP], total: 1 }),
      [SHEET]: sheetOf({ cp: [null] }),
    });
    expect(texts()).toContain('Impossible de charger vos classes.');

    isDown = false;
    await press('Réessayer');

    expect(texts()).toContain('CP-A');
  });

  it('finds what is left to do, and no figure to read first', async () => {
    await openWith(
      { [SHEET]: sheetOf({ cp: ['PRESENT'], ce: ['PRESENT'] }) },
      { totalStudents: 24, classesCount: 1, evalsToGrade: 2, todayLessons: 4 },
    );

    expect(waiting()).toEqual([
      'Évaluations à noter : 2, Il y manque des notes, Saisir les notes',
      "Cours aujourd'hui : 4, Voir",
    ]);
    expect(cards()).toEqual([]);

    await press('Évaluations à noter');
    expect(router.push).toHaveBeenCalledWith('/(app)/pedagogy/evaluations', { withAnchor: true });
  });

  it('of a nursery is told how many journals are written, and fills the rest', async () => {
    await openWith(
      {
        [CLASSES]: () => ({ items: [CP], total: 1 }),
        [SHEET]: sheetOf({ cp: ['PRESENT', 'PRESENT', 'ABSENT'] }),
        [JOURNAL]: () => ({ items: [], total: 1, page: 1, pageSize: 1 }),
      },
      {},
      NURSERY,
    );

    expect(plain()).toEqual(
      expect.arrayContaining(["Mes groupes aujourd'hui", 'Journaux remplis : 1 sur 2']),
    );
    await press('Remplir le journal');
    expect(router.push).toHaveBeenCalledWith('/(app)/life', expect.anything());
  });

  it('of a mixed school is told how many journals are written, as before, and no class asks for them', async () => {
    const calls = await openWith(
      { [SHEET]: sheetOf({ cp: ['PRESENT'], ce: ['PRESENT'] }) },
      { totalStudents: 38, journalToday: 3 },
      MIXED,
    );

    expect(waiting()).toEqual(['Journaux remplis : 3, sur 38 élèves, Voir']);
    expect(texts()).toEqual(expect.arrayContaining(['Appel fait', 'Appel fait']));
    expect(said()).not.toContain('Remplir le journal');
    expect(calls.filter(({ route }) => route === JOURNAL)).toEqual([]);

    await press('Journaux remplis');
    expect(router.push).toHaveBeenCalledWith('/(app)/life', expect.anything());
  });

  it('of a nursery reads that all is done once every child who came has a journal', async () => {
    await openWith(
      {
        [CLASSES]: () => ({ items: [CP], total: 1 }),
        // Neither the absent child nor the excused one is waited for.
        [SHEET]: sheetOf({ cp: ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] }),
        [JOURNAL]: () => ({ items: [], total: 2, page: 1, pageSize: 1 }),
      },
      {},
      NURSERY,
    );

    expect(texts()).toContain('Tout est fait');
    expect(said()).toContain("Voir l'appel de CP-A");
  });
});

it('shows the staff what they run, and nothing about money or marks', async () => {
  await openFor('STAFF', {
    ...REGISTER_CALLED,
    canteenToday: 41,
    busesActive: 2,
    infirmaryToday: 1,
  });

  expect(cards()).toEqual([
    "Repas réservés : 41, pour aujourd'hui",
    'Lignes de bus : 2, en service',
  ]);
  expect(texts()).toEqual(expect.arrayContaining(["Passages à l'infirmerie", '1']));
  expect(texts().filter((text) => /facture|paiement|moyenne/i.test(text))).toEqual([]);
});

describe('the way to the tools', () => {
  it('is on the first screen of the staff, whose bar has no room for them', async () => {
    await openFor('STAFF', REGISTER_CALLED);

    await press('Mes outils');

    expect(router.push).toHaveBeenCalledWith('/(app)/manage', { withAnchor: false });
  });

  it.each(['SCHOOL_ADMIN', 'TEACHER'] as const)(
    'is the tab « Plus » of %s, and is not repeated on their first screen',
    async (role) => {
      await openFor(role, REGISTER_CALLED);

      expect(said().filter((name) => /Mes outils|Gérer l'établissement/.test(name))).toEqual([]);
    },
  );

  it('stays there when the figures cannot be read', async () => {
    fakeSchoolApi({ [OVERVIEW]: () => refuse(500) });
    signIn('STAFF');

    await open(<DashboardScreen />);

    expect(buttonNames()).toEqual(expect.arrayContaining(['Réessayer']));
    await press('Mes outils');
    expect(router.push).toHaveBeenCalledWith('/(app)/manage', { withAnchor: false });
  });
});

it('says that the figures could not be read, and reads them again on demand', async () => {
  let isDown = true;
  fakeSchoolApi({ [OVERVIEW]: () => (isDown ? refuse(500) : overviewOf(REGISTER_CALLED)) });
  signIn('SCHOOL_ADMIN');
  await open(<DashboardScreen />);

  expect(texts()).toContain(
    'Impossible de charger votre tableau de bord. Vérifiez votre connexion, puis réessayez.',
  );
  expect(cards()).toEqual([]);

  isDown = false;
  await press('Réessayer');

  expect(cards()).toHaveLength(4);
});

describe('what waits for the direction', () => {
  it('comes first, the gravest at the top, each line with what it leads to', async () => {
    await openFor('SCHOOL_ADMIN', { ...REGISTER_CALLED, overduePayments: 3, overdueAmount: 450.5 });

    expect(texts()).toContain("À traiter aujourd'hui");
    expect(waiting()).toEqual([
      '3 factures en retard, 450,500 TND à recouvrer, Voir',
      'Absents : 2, Lina Ben Ali, Yassine Trabelsi, Voir',
      'Appel fait dans 2 classes sur 3, Voir',
    ]);
  });

  it('ends with the contracts that somebody has to decide about in time', async () => {
    await openFor('SCHOOL_ADMIN', { ...REGISTER_CALLED, contractsDue: 2 });

    expect(waiting().at(-1)).toMatch(/^2 échéances de contrat dans les 30 jours, .*, Voir$/);
  });

  it.each([
    ['3 factures en retard', '/(app)/manage/unpaid'],
    ['Absents', '/(app)/classes'],
    ['Appel fait dans 2 classes sur 3', '/(app)/classes'],
  ])('« %s » leads to the page about it', async (line, screen) => {
    await openFor('SCHOOL_ADMIN', { ...REGISTER_CALLED, overduePayments: 3, overdueAmount: 450.5 });

    await press(line);

    expect(router.push).toHaveBeenCalledWith(screen, expect.anything());
  });

  it('says so when nothing waits', async () => {
    await openFor('SCHOOL_ADMIN', {
      totalStudents: 60,
      classesCount: 3,
      attendanceTaken: true,
      classesMarked: 3,
      todayAttendance: { present: 60, absent: 0, late: 0, excused: 0 },
    });

    expect(waiting()).toEqual([]);
    expect(texts()).toContain('Rien à traiter pour le moment.');
  });

  it('is not shown to the staff, who decide nothing of it', async () => {
    await openFor('STAFF', { ...REGISTER_CALLED, overduePayments: 3 });

    expect(waiting()).toEqual([]);
    expect(texts()).not.toContain("À traiter aujourd'hui");
  });
});

it('gives the staff the way out of a shared device, which asks first', async () => {
  await openFor('STAFF', REGISTER_CALLED);

  await press('Se déconnecter');

  expect(plain()).toContain('Voulez-vous vraiment vous déconnecter ?');
});

it.each(['SCHOOL_ADMIN', 'TEACHER'] as const)('leads %s to the announcements', async (role) => {
  await openFor(role, {
    announcements: [{ title: 'Sortie au musée', date: '21/12/2026' }],
  });

  expect(texts()).toEqual(expect.arrayContaining(['Sortie au musée', '21/12/2026']));
  await press('Voir toutes les annonces');

  expect(router.push).toHaveBeenCalledWith('/(app)/messages/announcements', { withAnchor: true });
});
