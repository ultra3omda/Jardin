/** The canteen on a phone: what the kitchen must know of each child, and what parents see. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { JSX } from 'react';

import ManageCanteenScreen from '@/app/(app)/manage/canteen';
import ManageHealthScreen from '@/app/(app)/manage/health';
import ParentCanteenScreen from '@/app/(app)/parent/canteen';
import { CanteenSection } from '@/components/school-life/canteen-section';
import { endSession, openSession } from '@/lib/auth/session';
import type { UserRole } from '@/lib/auth/types';
import { empty, installFakeApi, json, type ApiCall, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

jest.setTimeout(60_000);

/** Half past midnight at school, still the day before in UTC. */
const NOW = Date.parse('2026-10-14T23:30:00.000Z');
const TODAY = '2026-10-15';
const TOMORROW = '2026-10-16';
/** Longer than all the retries of a request. */
const GIVEN_UP_MS = 10_000;

const MEALS = 'GET /api/canteen/reservations';
const MENUS = 'GET /api/canteen-menus';
const BOOKING = 'POST /api/canteen/reservations';
const CHILDREN = 'GET /api/students/my-children';

const LINA = { id: 'lina', firstName: 'Lina', lastName: 'Trabelsi', className: 'CP-A' };
const COUSCOUS = { id: 'd1', name: 'Couscous royal', allergens: ['amandes', 'gluten'] };

function menuOf(date: string, more = {}) {
  const courses = { starter: null, main: 'Poisson', dessert: null, vegetarian: null };
  return { id: `menu-${date}`, date, ...courses, dishes: [], allergens: [], ...more };
}
const MENU_WITH_DISHES = menuOf(TODAY, { dishes: [COUSCOUS], allergens: COUSCOUS.allergens });

function mealOf(studentName: string, more = {}) {
  return {
    id: `meal-${studentName}`,
    studentId: studentName,
    date: `${TODAY}T00:00:00.000Z`,
    status: 'RESERVED',
    studentName,
    className: 'CP-A',
    regime: 'STANDARD',
    dietNotes: null,
    allergies: [],
    warnings: [],
    ...more,
  };
}
/** Everything the kitchen can be told about a child. */
const ALLERGIC = {
  regime: 'HALAL',
  dietNotes: 'poulet seulement',
  allergies: [
    { source: 'MEAL_PLAN', text: 'Amandes' },
    { source: 'HEALTH_RECORD', text: 'amandes' },
    { source: 'DIETARY_RESTRICTIONS', text: 'Sans lactose' },
  ],
  warnings: [
    { dish: 'Couscous royal', contains: 'amandes', allergy: 'Amandes' },
    { dish: 'Gâteau aux amandes', contains: 'Gâteau aux amandes', allergy: 'Amandes' },
  ],
};

type Routes = Record<string, (call: ApiCall) => Response>;

interface Canteen {
  menus?: ReturnType<typeof menuOf>[];
  meals?: ReturnType<typeof mealOf>[];
  routes?: Routes;
}

/** The canteen of a school, as strict as the API on what it is asked. */
function fakeCanteen({ menus = [], meals = [], routes = {} }: Canteen = {}): FakeApi {
  return installFakeApi({
    [MENUS]: ({ query }) => {
      const { from = '', to = '9999' } = query;
      const items = menus.filter(({ date }) => date >= from && date <= to);
      return json(200, { items, total: items.length });
    },
    [MEALS]: ({ query }) =>
      json(
        200,
        meals.filter(
          ({ date, studentId }) =>
            date.startsWith(query.date ?? '') && studentId.startsWith(query.studentId ?? ''),
        ),
      ),
    [CHILDREN]: () => json(200, [LINA]),
    ...routes,
  });
}

async function openAs(role: UserRole, element: JSX.Element): Promise<Screen> {
  await openSession(sessionOf({ ...TEACHER, id: `user-${role}`, role }, 'current'));
  return render(<WithQueries>{element}</WithQueries>);
}

beforeEach(() => useFakeClock(NOW));
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe('Meals of the day in the kitchen', () => {
  const openKitchen = () => openAs('STAFF', <ManageCanteenScreen />);

  it('says the diet of each child, every allergy with who wrote it, and the dishes to check', async () => {
    fakeCanteen({ menus: [MENU_WITH_DISHES], meals: [mealOf('Ali Zouari', ALLERGIC)] });
    const screen = await openKitchen();

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Menu du jeudi 15 octobre',
        'amandes, gluten',
        'Halal : poulet seulement',
        'Allergie : Amandes (fiche régime, dossier médical)',
        'Restriction : Sans lactose (dossier médical)',
        'À vérifier : Couscous royal (amandes), Gâteau aux amandes',
      ]),
    );
  });

  it('names the children to check before anything else, but for a cancelled meal', async () => {
    fakeCanteen({
      menus: [MENU_WITH_DISHES],
      meals: [
        mealOf('Lina Trabelsi', { ...ALLERGIC, status: 'CANCELLED' }),
        mealOf('Ali Zouari', ALLERGIC),
      ],
    });
    const screen = await openKitchen();

    const texts = screen.texts();
    expect(texts.indexOf('À vérifier avant de servir')).toBeGreaterThan(-1);
    expect(texts.indexOf('À vérifier avant de servir')).toBeLessThan(texts.indexOf('Ali Zouari'));
    expect(texts).toContain(
      'Ali Zouari (CP-A) : Couscous royal (amandes), Gâteau aux amandes. Noté : « Amandes ».',
    );
    expect(texts.filter((text) => text.startsWith('Lina Trabelsi'))).toEqual(['Lina Trabelsi']);
    expect(texts.filter((text) => text.startsWith('À vérifier :'))).toHaveLength(1);
  });

  it('counts the meals to prepare by diet', async () => {
    fakeCanteen({
      meals: [
        mealOf('Ali Zouari'),
        mealOf('Lina Trabelsi', { regime: 'HALAL' }),
        mealOf('Sami Gharbi', { status: 'SERVED' }),
        mealOf('Nour Ayari', { status: 'CANCELLED' }),
      ],
    });
    const screen = await openKitchen();

    expect(screen.texts()).toContain('3 repas : 2 Standard, 1 Halal');
  });

  it('says that no allergy is compared when the day has no menu', async () => {
    fakeCanteen({ meals: [mealOf('Ali Zouari')] });
    const screen = await openKitchen();

    expect(screen.shows('les allergies des enfants ne sont comparées à aucun plat')).toBe(true);
  });

  it('starts on the day of the school, and goes to the next one', async () => {
    const api = fakeCanteen({ meals: [mealOf('Ali Zouari')] });
    const screen = await openKitchen();
    await screen.press('Jour suivant');

    expect(api.callsTo(MEALS).map(({ query }) => query.date)).toEqual([TODAY, TOMORROW]);
    expect(screen.texts()).toContain('Aucun repas réservé');
    expect(screen.texts()).not.toContain('Ali Zouari');
  });

  it('never presents meals that did not load as a day without meals', async () => {
    fakeCanteen({ routes: { [MEALS]: () => json(503, {}), [MENUS]: () => json(503, {}) } });
    const screen = await openKitchen();
    await screen.wait(GIVEN_UP_MS);

    expect(screen.texts()).toContain('Impossible de charger les repas.');
    expect(screen.texts()).toContain('Impossible de charger le menu de ce jour.');
    expect(screen.texts()).not.toContain('Aucun repas réservé');
    expect(screen.shows('Aucun menu pour ce jour')).toBe(false);
  });

  const DIET = { id: 'mp1', studentId: 'lina', regime: 'HALAL', allergies: 'Noix' };
  const DIET_ROW = 'Lina TrabelsiHalal · allergies : Noix';
  const RECORD = { id: 'hr1', studentId: 'lina', studentName: 'Lina Trabelsi', allergies: 'Noix' };
  const changes: Array<[string, JSX.Element, (screen: Screen) => Promise<void>]> = [
    [
      'a menu is added',
      <ManageCanteenScreen key="menus" />,
      async (screen) => {
        await screen.press('Menus', 'tab');
        await screen.press('Nouveau menu');
        await screen.press('Créer');
      },
    ],
    [
      'a menu is corrected',
      <ManageCanteenScreen key="menu" />,
      async (screen) => {
        await screen.press('Menus', 'tab');
        await screen.press('Modifier le menu du jeudi 15 octobre');
        await screen.press('Enregistrer');
      },
    ],
    [
      'a menu is removed',
      <ManageCanteenScreen key="old-menu" />,
      async (screen) => {
        await screen.press('Menus', 'tab');
        await screen.press('Supprimer le menu du jeudi 15 octobre');
        await screen.press('Supprimer');
      },
    ],
    [
      'a diet is changed',
      <ManageCanteenScreen key="diets" />,
      async (screen) => {
        await screen.press('Régimes', 'tab');
        await screen.press(DIET_ROW);
        await screen.press('Enregistrer');
      },
    ],
    [
      'a diet is removed',
      <ManageCanteenScreen key="diet" />,
      async (screen) => {
        await screen.press('Régimes', 'tab');
        await screen.press(DIET_ROW);
        await screen.press('Supprimer ce régime');
        await screen.press('Supprimer');
      },
    ],
    [
      'a health record is added',
      <ManageHealthScreen key="new-record" />,
      async (screen) => {
        await screen.press('Nouveau dossier');
        await screen.press('Élève. Choisir un élève…');
        await screen.press('Trabelsi Lina');
        await screen.press('Enregistrer');
      },
    ],
    [
      'a health record is corrected',
      <ManageHealthScreen key="old-record" />,
      async (screen) => {
        await screen.press('Modifier le dossier de Lina Trabelsi');
        await screen.press('Enregistrer');
      },
    ],
    [
      'a health record is removed',
      <ManageHealthScreen key="record" />,
      async (screen) => {
        await screen.press('Supprimer le dossier de Lina Trabelsi');
        await screen.press('Supprimer');
      },
    ],
  ];

  it.each(changes)('compares the meals again once %s', async (_what, place, change) => {
    const pupils = [{ ...LINA, classId: 'c1', photoUrl: null }];
    const api = fakeCanteen({
      meals: [mealOf('Lina Trabelsi')],
      menus: [menuOf(TODAY)],
      routes: {
        'GET /api/students/directory': () => json(200, { items: pupils, total: 1 }),
        'GET /api/meal-plans': () => json(200, { items: [DIET], total: 1 }),
        'GET /api/health-records': () => json(200, { items: [RECORD], total: 1 }),
        'GET /api/canteen/dishes': () => json(200, []),
        'POST /api/canteen-menus': () => json(201, {}),
        [`PATCH /api/canteen-menus/menu-${TODAY}`]: () => json(200, {}),
        [`DELETE /api/canteen-menus/menu-${TODAY}`]: () => empty(204),
        'PATCH /api/meal-plans/mp1': () => json(200, {}),
        'DELETE /api/meal-plans/mp1': () => empty(204),
        'POST /api/health-records': () => json(201, {}),
        'PATCH /api/health-records/hr1': () => json(200, {}),
        'DELETE /api/health-records/hr1': () => empty(204),
      },
    });
    const before = await openKitchen();
    before.unmount();
    const screen = await render(<WithQueries>{place}</WithQueries>);
    await change(screen);
    screen.unmount();
    const readBefore = api.callsTo(MEALS).length;

    await render(
      <WithQueries>
        <ManageCanteenScreen />
      </WithQueries>,
    );
    expect(api.callsTo(MEALS)).toHaveLength(readBefore + 1);
  });
});

describe('Canteen of a parent', () => {
  const openWeek = () => openAs('PARENT', <ParentCanteenScreen />);

  it('tells what is served, what it contains, and what to check for their child', async () => {
    fakeCanteen({
      menus: [MENU_WITH_DISHES, menuOf(TOMORROW)],
      meals: [mealOf('lina', ALLERGIC)],
    });
    const screen = await openWeek();

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Ce que la cantine sait de Lina',
        'Allergie : Amandes (fiche régime, dossier médical)',
        'Couscous royal',
        'amandes, gluten',
        'À vérifier : Couscous royal (amandes), Gâteau aux amandes',
        'Poisson',
        'Non renseignés',
        'Pas encore de menu.',
      ]),
    );
  });

  it('starts on the day of the school', async () => {
    fakeCanteen();
    const screen = await openWeek();

    expect(screen.shows('jeudi 15 octobre')).toBe(true);
    expect(screen.shows('mercredi 21 octobre')).toBe(true);
    expect(screen.shows('mercredi 14 octobre')).toBe(false);
  });

  it('books a meal, then cancels it', async () => {
    const meals: ReturnType<typeof mealOf>[] = [];
    const api = fakeCanteen({
      meals,
      routes: {
        [BOOKING]: () => {
          meals.push(mealOf('lina', { id: 'm1' }));
          return json(201, {});
        },
        'PATCH /api/canteen/reservations/m1': () => {
          meals.splice(0, 1, mealOf('lina', { id: 'm1', status: 'CANCELLED' }));
          return json(200, {});
        },
      },
    });
    const screen = await openWeek();

    await screen.press('Réserver le repas du jeudi 15 octobre');
    expect(api.callsTo(BOOKING)[0]?.body).toEqual({ studentId: 'lina', date: TODAY });
    expect(screen.texts()).toContain('Repas réservé pour le jeudi 15 octobre.');

    await screen.press('Annuler le repas du jeudi 15 octobre');
    expect(api.callsTo('PATCH /api/canteen/reservations/m1')[0]?.body).toEqual({
      status: 'CANCELLED',
    });
    expect(screen.texts()).toContain('Repas annulé pour le jeudi 15 octobre.');
  });

  it('says why a meal is not booked, next to its day: the top of the list is out of sight', async () => {
    const message = "Cet élève n'existe pas ou n'est plus dans l'établissement.";
    fakeCanteen({
      routes: { [BOOKING]: () => json(404, { code: 'STUDENT_NOT_FOUND', message }) },
    });
    const screen = await openWeek();
    await screen.press('Réserver le repas du mercredi 21 octobre');

    const refusal = `Le repas du mercredi 21 octobre n'est pas réservé. ${message}`;
    screen.byRole('alert', refusal);
    const texts = screen.texts();
    expect(texts.indexOf(refusal)).toBeGreaterThan(texts.indexOf('mercredi 21 octobre'));
  });

  it('never tells a parent that they have no child when the children did not load', async () => {
    fakeCanteen({ routes: { [CHILDREN]: () => json(503, {}) } });
    const screen = await openWeek();
    await screen.wait(GIVEN_UP_MS);

    expect(screen.texts()).toContain('Impossible de charger vos enfants.');
    expect(screen.texts()).not.toContain('Aucun enfant');
  });

  it('never takes a menu that did not load for a day without one', async () => {
    fakeCanteen({ meals: [mealOf('lina')], routes: { [MENUS]: () => json(503, {}) } });
    const screen = await openWeek();
    await screen.wait(GIVEN_UP_MS);

    expect(screen.texts()).toContain('Impossible de charger les menus.');
    expect(screen.texts()).not.toContain('Pas encore de menu.');
    expect(screen.allByRole('button', 'Annuler le repas du jeudi 15 octobre')).toHaveLength(1);
  });
});

describe('Menus of the canteen', () => {
  it('say what the dishes contain, and when nobody wrote it', async () => {
    fakeCanteen({ menus: [menuOf(TOMORROW), MENU_WITH_DISHES] });
    const screen = await openAs('PARENT', <CanteenSection />);

    expect(screen.texts()).toEqual([
      'vendredi 16 octobre',
      'Plat',
      'Poisson',
      'Allergènes',
      'Non renseignés',
      'jeudi 15 octobre',
      'Plat',
      'Poisson',
      'Plats servis',
      'Couscous royal',
      'Allergènes',
      'amandes, gluten',
    ]);
  });
});
