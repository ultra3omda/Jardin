import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  closeSchool,
  fakeSchoolApi,
  paginatedStudents,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Meal } from '@/lib/api/canteen-reservation';
import { ReservationsClient } from '../reservations-client';

const LINA = pupil('s1', 'Lina', 'Ben Ali', 'c1');
const ADAM = pupil('s2', 'Adam', 'Mansour', 'c1');
const ELYES = pupil('s3', 'Élyes', 'Zouari', 'c2');
const wholeSchool = () => ({ items: [LINA, ADAM, ELYES], total: 3 });
const MEAL_OF_LINA: Meal = {
  id: 'r1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  className: 'CP-A',
  date: '2026-12-01',
  status: 'RESERVED',
  regime: 'STANDARD',
  dietNotes: null,
  allergies: [],
  warnings: [],
};

/** The same name comes back every year. */
const cpA = (id: string, schoolYear: string) => ({ id, name: 'CP-A', level: 'CP', schoolYear });

function canteenOf(pupils: () => unknown) {
  return {
    '/api/students/directory': pupils,
    '/api/students': paginatedStudents([LINA, ADAM, ELYES]),
    '/api/classes': () => ({ items: [cpA('c1', '2026-2027')], total: 1 }),
    '/api/canteen/reservations': () => [MEAL_OF_LINA],
    '/api/canteen-menus': () => ({ items: [], total: 0 }),
  };
}

/** Opens the screen and picks CP-A once the classes are there. */
async function openClass() {
  const user = userEvent.setup();
  renderScreen(<ReservationsClient />);
  await screen.findByRole('option', { name: 'CP-A' });
  await user.selectOptions(screen.getByLabelText('Classe'), 'CP-A');
  return user;
}

beforeEach(() => {
  signIn('STAFF');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T09:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  closeSchool();
});

describe('Réservations cantine', () => {
  it('lists the pupils of the chosen class with their reservation', async () => {
    fakeSchoolApi(canteenOf(wholeSchool));

    await openClass();

    expect(await screen.findByRole('row', { name: /Adam Mansour.*Non réservé/ })).toBeVisible();
    expect(screen.getByRole('row', { name: /Lina Ben Ali.*Standard Réservé/ })).toBeVisible();
    expect(screen.queryByText('Élyes Zouari')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réserver toute la classe' })).toBeEnabled();
  });

  it('offers the classes of this year first, and says the year of the others', async () => {
    // As the API sends them: the latest year first, even when it is only being prepared.
    const items = [cpA('c3', '2027-2028'), cpA('c1', '2026-2027'), cpA('c0', '2025-2026')];
    const requested = fakeSchoolApi({
      ...canteenOf(wholeSchool),
      '/api/classes': () => ({ items, total: 3 }),
    });
    renderScreen(<ReservationsClient />);
    const picker = within(screen.getByLabelText('Classe'));

    await waitFor(() =>
      expect(picker.getAllByRole('option').map(({ textContent }) => textContent)).toEqual([
        'Toutes les classes',
        'CP-A',
        'CP-A (2025-2026)',
        'CP-A (2027-2028)',
      ]),
    );
    const groups = picker.getAllByRole('group').map((group) => group.getAttribute('label'));
    expect(groups).toEqual(['Année 2026-2027', 'Année 2025-2026', 'Année 2027-2028']);

    await userEvent.setup().selectOptions(screen.getByLabelText('Classe'), 'CP-A');
    await waitFor(() =>
      expect(requested).toContain('/api/canteen/reservations?date=2026-12-01&classId=c1'),
    );
  });

  it('asks for no pupil until a class is chosen', async () => {
    const requested = fakeSchoolApi(canteenOf(wholeSchool));
    renderScreen(<ReservationsClient />);

    await screen.findByRole('row', { name: /Lina Ben Ali/ });

    expect(requested.filter((url) => url.startsWith('/api/students'))).toEqual([]);
  });

  it('says so when the pupils cannot be loaded, and recovers on retry', async () => {
    let isDown = true;
    fakeSchoolApi(canteenOf(() => (isDown ? refuse(503) : wholeSchool())));
    const user = await openClass();
    await screen.findByText('Impossible de charger les réservations.');

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    await waitFor(() => expect(screen.getByText('Lina Ben Ali')).toBeInTheDocument());
  });
});
