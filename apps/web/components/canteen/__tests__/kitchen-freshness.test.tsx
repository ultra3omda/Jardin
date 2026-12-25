import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DishesClient } from '@/app/[locale]/(app)/canteen/dishes/dishes-client';
import { ReservationsClient } from '@/app/[locale]/(app)/canteen/reservations/reservations-client';
import { HealthRecordsSection } from '@/components/health/health-records-section';
import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { MealPlansSection } from '../meal-plans-section';
import { MenusSection } from '../menus-section';

const LINA = { studentId: 's1', studentName: 'Lina Ben Ali' };
const COUSCOUS = { id: 'd1', name: 'Couscous', ingredients: [], allergens: [], active: true };

interface Change {
  what: string;
  path: string;
  entry: { id: string };
  screenOf: ReactElement;
}

const CHANGES: Change[] = [
  {
    what: 'a diet',
    path: '/api/meal-plans',
    entry: { id: 'x1', ...LINA, regime: 'HALAL', active: true } as { id: string },
    screenOf: <MealPlansSection canManage />,
  },
  {
    what: 'a health record',
    path: '/api/health-records',
    entry: { id: 'x1', ...LINA, allergies: 'Arachides' } as { id: string },
    screenOf: <HealthRecordsSection canManage />,
  },
  {
    what: 'a menu',
    path: '/api/canteen-menus',
    entry: { id: 'x1', date: '2026-12-24', dishes: [], allergens: [] } as { id: string },
    screenOf: <MenusSection canManage />,
  },
  {
    what: 'a dish',
    path: '/api/canteen/dishes',
    entry: COUSCOUS,
    screenOf: <DishesClient />,
  },
];

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('The meals of the day in the kitchen', () => {
  it.each(CHANGES)(
    'are read again as soon as $what is changed or removed',
    async ({ path, entry, screenOf }) => {
      const user = userEvent.setup();
      const requested = fakeSchoolApi({
        '/api/classes': () => ({ items: [], total: 0 }),
        '/api/canteen/reservations': () => [],
        '/api/canteen-menus': () => ({ items: [], total: 0 }),
        ...fakeRegister(path, [entry]).routes,
        // The catalogue is a bare list, unlike the others.
        '/api/canteen/dishes': () => [COUSCOUS],
      });
      const timesRead = () =>
        requested.filter((url) => url.startsWith('/api/canteen/reservations')).length;
      renderScreen(
        <>
          <ReservationsClient />
          {screenOf}
        </>,
      );

      await user.click(await screen.findByRole('button', { name: /^Modifier/ }));
      await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
      await waitFor(() => expect(timesRead()).toBe(2));

      await user.click(await screen.findByRole('button', { name: /^Supprimer/ }));
      const dialog = within(screen.getByRole('dialog'));
      await user.click(dialog.getByRole('button', { name: 'Supprimer' }));
      await waitFor(() => expect(timesRead()).toBe(3));
    },
  );
});
