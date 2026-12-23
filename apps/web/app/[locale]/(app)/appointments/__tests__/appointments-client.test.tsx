import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  browserTab,
  fakeSchoolApi,
  paginatedStudents,
  pupil,
  signIn,
  signOut,
} from '@/lib/api/__tests__/fake-school-api';
import { AppointmentsClient } from '../appointments-client';

const LINA = pupil('s1', 'Lina', 'Ben Ali');

function appointment(id: string, studentId: string) {
  return {
    id,
    slotId: `slot-${id}`,
    typeId: 'type1',
    parentUserId: 'p1',
    studentId,
    status: 'REQUESTED',
    note: null,
    slot: {
      startsAt: '2026-12-10T09:00:00.000Z',
      endsAt: '2026-12-10T09:30:00.000Z',
      staffUserId: 'u1',
    },
  };
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  signOut();
  vi.unstubAllGlobals();
});

describe('Rendez-vous', () => {
  it('names the pupil of each appointment, never a technical id', async () => {
    fakeSchoolApi({
      '/api/students/directory': () => ({ items: [LINA], total: 1 }),
      '/api/students': paginatedStudents([LINA]),
      '/api/appointments/types': () => [],
      '/api/appointments/slots': () => [],
      '/api/appointments': () => [appointment('a1', 's1'), appointment('a2', 'left')],
      '/api/users/staff': () => ({ items: [], total: 0 }),
      '/api/parents': () => ({ items: [], total: 0 }),
    });

    render(<AppointmentsClient />, { wrapper: browserTab() });

    expect(await screen.findByRole('cell', { name: 'Lina Ben Ali' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Ancien élève' })).toBeInTheDocument();
    expect(screen.queryByText('left')).not.toBeInTheDocument();
  });
});
