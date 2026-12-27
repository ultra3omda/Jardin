import { renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { onClass, useAskedClass } from '@/lib/school/use-asked-class';
import type { AuthTenant, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { useClassTasks } from '../use-class-tasks';

vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

afterEach(closeSchool);

function Tasks() {
  return (
    <ul>
      {useClassTasks('c1').map(({ href }) => (
        <li key={href}>{href}</li>
      ))}
    </ul>
  );
}

/** What someone finds under the class c1. `taught` is what a teacher teaches. */
function openAs(role: UserRole, { type = 'PRIMARY_SCHOOL', taught = ['c1'] }: School = {}) {
  signIn(role);
  useAuthStore.setState({ tenant: { id: 't1', name: 'Lac', slug: 'lac', type } as AuthTenant });
  const items = taught.map((id) => ({ id }));
  const sent = fakeSchoolRoutes({ 'GET /api/classes': () => ({ items, total: items.length }) });
  renderScreen(<Tasks />);
  const shown = () => screen.queryAllByRole('listitem').map(({ textContent }) => textContent);
  return { sent, shown };
}

interface School {
  type?: AuthTenant['type'];
  taught?: string[];
}

const [ROLL_CALL, MARKS, TIMETABLE] = [
  '/absences?class=c1',
  '/classes/c1/grades',
  '/schedule?class=c1',
];

describe('What is done every day for a class', () => {
  it('is the roll call, the marks and the timetable for the direction', () => {
    expect(openAs('SCHOOL_ADMIN').shown()).toEqual([ROLL_CALL, MARKS, TIMETABLE]);
  });

  it('is not the timetable for a teacher, whose page shows their own week', async () => {
    const { shown } = openAs('TEACHER');
    await waitFor(() => expect(shown()).toEqual([ROLL_CALL, MARKS]));
  });

  it('is only the roll call in the class of a colleague, where marks can only be read', async () => {
    const { sent, shown } = openAs('TEACHER', { taught: ['c2'] });
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(shown()).toEqual([ROLL_CALL]);
  });

  it('has no marks in a nursery', () => {
    expect(openAs('SCHOOL_ADMIN', { type: 'KINDERGARTEN' }).shown()).toEqual([
      ROLL_CALL,
      TIMETABLE,
    ]);
  });

  it.each(['PARENT', 'STAFF'] as const)('is nothing for a %s', (role) => {
    expect(openAs(role).shown()).toEqual([]);
  });
});

describe('The class an address asks for', () => {
  const classes = [{ id: 'c1' }, { id: 'c2' }];
  const asked = () => renderHook(() => useAskedClass(classes)).result.current;

  it('is one of those the person may choose', () => {
    goTo(`/fr${onClass('/absences', 'c2')}`);
    expect(asked()).toBe('c2');
  });

  it.each(['/fr/absences', '/fr/absences?class=somebody-else'])('is none on %s', (address) => {
    goTo(address);
    expect(asked()).toBeUndefined();
  });
});
