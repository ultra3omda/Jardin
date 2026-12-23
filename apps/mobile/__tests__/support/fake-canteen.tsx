/** The canteen of a school at half past midnight, for the tests of the kitchen and of the parents. */
import type { JSX } from 'react';

import { openSession } from '@/lib/auth/session';
import type { UserRole } from '@/lib/auth/types';
import { installFakeApi, json, type ApiCall, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

/** Half past midnight at school, still the day before in UTC. */
export const NOW = Date.parse('2026-10-14T23:30:00.000Z');
export const TODAY = '2026-10-15';
export const TOMORROW = '2026-10-16';
/** Longer than all the retries of a request. */
export const GIVEN_UP_MS = 10_000;

export const MEALS = 'GET /api/canteen/reservations';
export const MENUS = 'GET /api/canteen-menus';
export const BOOKING = 'POST /api/canteen/reservations';
export const CHILDREN = 'GET /api/students/my-children';

export const LINA = { id: 'lina', firstName: 'Lina', lastName: 'Trabelsi', className: 'CP-A' };
const COUSCOUS = { id: 'd1', name: 'Couscous royal', allergens: ['amandes', 'gluten'] };

export function menuOf(date: string, more = {}) {
  const courses = { starter: null, main: 'Poisson', dessert: null, vegetarian: null };
  return { id: `menu-${date}`, date, ...courses, dishes: [], allergens: [], ...more };
}
export const MENU_WITH_DISHES = menuOf(TODAY, {
  dishes: [COUSCOUS],
  allergens: COUSCOUS.allergens,
});

export function mealOf(studentName: string, more = {}) {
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
export const ALLERGIC = {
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
export function fakeCanteen({ menus = [], meals = [], routes = {} }: Canteen = {}): FakeApi {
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

export async function openAs(role: UserRole, element: JSX.Element): Promise<Screen> {
  await openSession(sessionOf({ ...TEACHER, id: `user-${role}`, role }, 'current'));
  return render(<WithQueries>{element}</WithQueries>);
}
