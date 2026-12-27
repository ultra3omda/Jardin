import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { onClass, useAskedClass } from '@/lib/school/use-asked-class';
import type { AuthTenant, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { useClassTasks } from '../use-class-tasks';

vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

afterEach(closeSchool);

const tasksOf = (role: UserRole, type: AuthTenant['type'] = 'PRIMARY_SCHOOL') => {
  signIn(role);
  useAuthStore.setState({ tenant: { id: 't1', name: 'Lac', slug: 'lac', type } as AuthTenant });
  return renderHook(() => useClassTasks('c1')).result.current.map(({ href }) => href);
};

describe('What is done every day for a class', () => {
  it('is the roll call, the marks and the timetable for the direction', () => {
    expect(tasksOf('SCHOOL_ADMIN')).toEqual([
      '/absences?class=c1',
      '/classes/c1/grades',
      '/schedule?class=c1',
    ]);
  });

  it('is not the timetable for a teacher, whose page shows their own week', () => {
    expect(tasksOf('TEACHER')).toEqual(['/absences?class=c1', '/classes/c1/grades']);
  });

  it('has no marks in a nursery', () => {
    expect(tasksOf('SCHOOL_ADMIN', 'KINDERGARTEN')).not.toContain('/classes/c1/grades');
  });

  it.each(['PARENT', 'STAFF'] as const)('is nothing for a %s', (role) => {
    expect(tasksOf(role)).toEqual([]);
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
