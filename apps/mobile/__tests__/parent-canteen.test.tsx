/** The canteen of a parent on a phone: the menus of the week and the meals of their child. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ParentCanteenScreen from '@/app/(app)/parent/canteen';
import { endSession } from '@/lib/auth/session';
import { json } from '@/lib/test-utils/fake-api';
import { useFakeClock } from '@/lib/test-utils/render';
import {
  ALLERGIC,
  BOOKING,
  CHILDREN,
  GIVEN_UP_MS,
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

beforeEach(() => useFakeClock(NOW));
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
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
        'Allergie : Amandes (fiche régime, dossier de santé)',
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

    expect(screen.shows('Jeudi 15 octobre')).toBe(true);
    expect(screen.shows('Mercredi 21 octobre')).toBe(true);
    expect(screen.shows('Mercredi 14 octobre')).toBe(false);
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
    expect(texts.indexOf(refusal)).toBeGreaterThan(texts.indexOf('Mercredi 21 octobre'));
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
