/** The canteen on a phone: what the kitchen must know of each child before it serves. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { JSX } from 'react';

import ManageCanteenScreen from '@/app/(app)/manage/canteen';
import ManageHealthScreen from '@/app/(app)/manage/health';
import { CanteenSection } from '@/components/school-life/canteen-section';
import { endSession } from '@/lib/auth/session';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { empty, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import {
  ALLERGIC,
  GIVEN_UP_MS,
  LINA,
  MEALS,
  MENUS,
  MENU_WITH_DISHES,
  NOW,
  TODAY,
  TOMORROW,
  fakeCanteen,
  mealOf,
  menuOf,
  openAs,
} from './support/fake-canteen';

jest.setTimeout(60_000);

// The part of a screen that is shown is in its address: each test opens the screen afresh.
beforeEach(() => {
  useFakeClock(NOW);
  visit('/manage/canteen');
});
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
        'Allergie : Amandes (fiche régime, dossier de santé)',
        'Restriction : Sans lactose (dossier de santé)',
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

  it('names once a dish that goes against two notes', async () => {
    const yoghurt = { dish: 'Yaourt', contains: 'lait' };
    const warnings = ['Lait', 'Sans lactose'].map((allergy) => ({ ...yoghurt, allergy }));
    fakeCanteen({
      menus: [MENU_WITH_DISHES],
      meals: [mealOf('Ali Zouari', { ...ALLERGIC, warnings })],
    });
    const screen = await openKitchen();

    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Ali Zouari (CP-A) : Yaourt (lait). Noté : « Lait », « Sans lactose ».',
        'À vérifier : Yaourt (lait)',
      ]),
    );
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

  it('says how many of them are served already, and where each meal stands', async () => {
    fakeCanteen({
      meals: [
        mealOf('Ali Zouari'),
        mealOf('Sami Gharbi', { status: 'SERVED' }),
        mealOf('Nour Ayari', { status: 'CANCELLED' }),
      ],
    });
    const screen = await openKitchen();

    expect(screen.texts()).toContain('1 servi sur 2');
    expect(screen.texts()).toEqual(expect.arrayContaining(['Réservé', 'Servi', 'Annulé']));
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
        await screen.press('Trabelsi Lina', 'radio');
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

    // Opened again from the hub, the canteen starts on the meals of the day.
    visit('/manage/canteen');
    await render(
      <WithQueries>
        <ManageCanteenScreen />
      </WithQueries>,
    );
    expect(api.callsTo(MEALS)).toHaveLength(readBefore + 1);
  });
});

describe('Menus of the canteen', () => {
  it('say what the dishes contain, and when nobody wrote it', async () => {
    fakeCanteen({ menus: [menuOf(TOMORROW), MENU_WITH_DISHES] });
    const screen = await openAs('PARENT', <CanteenSection />);

    expect(screen.texts()).toEqual([
      'Vendredi 16 octobre',
      'Plat',
      'Poisson',
      'Allergènes',
      'Non renseignés',
      'Jeudi 15 octobre',
      'Plat',
      'Poisson',
      'Plats servis',
      'Couscous royal',
      'Allergènes',
      'amandes, gluten',
    ]);
  });

  it('do not repeat a dish that a course names already', async () => {
    fakeCanteen({ menus: [{ ...MENU_WITH_DISHES, main: 'Couscous royal' }] });
    const screen = await openAs('PARENT', <CanteenSection />);

    expect(screen.texts()).toEqual([
      'Jeudi 15 octobre',
      'Plat',
      'Couscous royal',
      'Allergènes',
      'amandes, gluten',
    ]);
  });
});
