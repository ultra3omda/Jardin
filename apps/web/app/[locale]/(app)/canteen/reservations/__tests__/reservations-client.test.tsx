import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  browserTab,
  fakeSchoolApi,
  paginatedStudents,
  pupil,
  refuse,
  signIn,
  signOut,
} from '@/lib/api/__tests__/fake-school-api';
import { ReservationsClient } from '../reservations-client';

const LINA = pupil('s1', 'Lina', 'Ben Ali', 'c1');
const ADAM = pupil('s2', 'Adam', 'Mansour', 'c1');
const ELYES = pupil('s3', 'Élyes', 'Zouari', 'c2');
const wholeSchool = () => ({ items: [LINA, ADAM, ELYES], total: 3 });

function canteenOf(pupils: () => unknown) {
  return {
    '/api/students/directory': pupils,
    '/api/students': paginatedStudents([LINA, ADAM, ELYES]),
    '/api/classes': () => ({ items: [{ id: 'c1', name: 'CP-A' }], total: 1 }),
    '/api/canteen/reservations': () => [
      { id: 'r1', studentId: 's1', date: '2026-12-01', status: 'RESERVED' },
    ],
  };
}

/** Opens the screen and picks CP-A once the classes are there. */
async function openClass() {
  const user = userEvent.setup();
  render(<ReservationsClient />, { wrapper: browserTab() });
  await screen.findByRole('option', { name: 'CP-A' });
  await user.selectOptions(screen.getByLabelText('Classe'), 'CP-A');
  return user;
}

beforeEach(() => signIn('STAFF'));
afterEach(() => {
  signOut();
  vi.unstubAllGlobals();
});

describe('Réservations cantine', () => {
  it('lists the pupils of the chosen class with their reservation', async () => {
    fakeSchoolApi(canteenOf(wholeSchool));

    await openClass();

    expect(await screen.findByRole('row', { name: /Lina Ben Ali Réservé/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Adam Mansour Non réservé/ })).toBeInTheDocument();
    expect(screen.queryByText('Élyes Zouari')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réserver toute la classe' })).toBeEnabled();
  });

  it('asks for no pupil until a class is chosen', async () => {
    const requested = fakeSchoolApi(canteenOf(wholeSchool));
    render(<ReservationsClient />, { wrapper: browserTab() });

    await screen.findByRole('option', { name: 'CP-A' });

    expect(requested).toEqual(['/api/classes']);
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
