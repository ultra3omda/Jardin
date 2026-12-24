/** The first screen of the team of a school on the phone: true figures, and the way to the rest. */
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

/** The cards of figures, as a screen reader says them. */
const cards = () =>
  buttonNames()
    .map((name) => name.replace(/\s/g, ' '))
    .filter((name) => name.includes(' : '));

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

    expect(texts()).toEqual(
      expect.arrayContaining(['Présents', '36', 'Lina Ben Ali', 'Sami Gharbi', 'Retard']),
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
    expect(texts()).not.toContain('Présents');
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

  it('says how the day of the children goes to an educator', async () => {
    await openFor('TEACHER', DAY, NURSERY);

    expect(cards()).toEqual([
      'Enfants de mes groupes : 60, 3 groupes',
      'Enfants présents : 37, sur 60 enfants',
      'Journaux remplis : 14, sur 60 enfants',
    ]);
  });
});

it('shows a teacher the marks that are waited for and the lessons of the day', async () => {
  await openFor('TEACHER', {
    totalStudents: 24,
    classesCount: 1,
    evalsToGrade: 2,
    todayLessons: 4,
  });

  expect(cards()).toEqual([
    'Mes élèves : 24, 1 classe',
    'Évaluations à noter : 2, Il y manque des notes',
    "Cours aujourd'hui : 4",
  ]);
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
  it.each([
    ['SCHOOL_ADMIN', "Gérer l'établissement"],
    ['TEACHER', 'Mes outils'],
    ['STAFF', 'Mes outils'],
  ] as const)('is open to %s: « %s »', async (role, name) => {
    await openFor(role, REGISTER_CALLED);

    await press(name);

    expect(router.push).toHaveBeenCalledWith('/(app)/manage', { withAnchor: false });
  });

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

it('leads to the announcements', async () => {
  await openFor('TEACHER', { announcements: [{ title: 'Sortie au musée', date: '21/12/2026' }] });

  expect(texts()).toEqual(expect.arrayContaining(['Sortie au musée', '21/12/2026']));
  await press('Voir toutes les annonces');

  expect(router.push).toHaveBeenCalledWith('/(app)/messages/announcements', { withAnchor: true });
});
