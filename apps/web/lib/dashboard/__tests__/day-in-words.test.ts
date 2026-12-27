import { describe, expect, it } from 'vitest';

import type { DashboardOverview } from '@/lib/api/dashboard';
import type { TenantType, UserRole } from '@/lib/auth/types';

import { dayInWords } from '../day-in-words';
import { anOverview, FULL_DAY } from './an-overview';
import { wordsFor } from './words';

const SUNDAY = '2026-12-27';

const told = (
  role: UserRole,
  known: Partial<DashboardOverview>,
  school: TenantType = 'PRIMARY_SCHOOL',
) => dayInWords({ role, school }, { ...FULL_DAY, ...known }, wordsFor(school));

describe('the day in a sentence or two, under the greeting', () => {
  it('tells the direction who is missing, and what is late', () => {
    expect(told('SCHOOL_ADMIN', {})).toBe(
      "2 absences ou retards aujourd'hui. 1 facture en retard.",
    );
  });

  it('says that all is well when it is', () => {
    const nobody = { present: 14, absent: 0, late: 0, excused: 0 };
    const allWell = { todayAttendance: nobody, overduePayments: 0 };
    expect(told('SCHOOL_ADMIN', { ...allWell, classesMarked: 2 })).toBe(
      'Personne ne manque. Aucune facture en retard.',
    );
    // One class out of two was called: nobody can say that no one is missing.
    expect(told('SCHOOL_ADMIN', allWell)).toBe(
      'Appel fait dans 1 classe sur 2. Aucune facture en retard.',
    );
  });

  it('says that the register is still to be called, except on a Sunday', () => {
    const notCalled = { attendanceTaken: false, overduePayments: 0 };
    expect(told('SCHOOL_ADMIN', notCalled)).toBe(
      "L'appel n'est pas encore fait aujourd'hui. Aucune facture en retard.",
    );
    expect(told('SCHOOL_ADMIN', { ...notCalled, today: SUNDAY })).toBe('Aucune facture en retard.');
  });

  it('never speaks of money to the staff', () => {
    expect(told('STAFF', {})).toBe("2 absences ou retards aujourd'hui.");
  });

  it('tells a teacher their lessons and the tests that wait for marks', () => {
    expect(told('TEACHER', {})).toBe("5 cours aujourd'hui. 2 évaluations à noter.");
    expect(told('TEACHER', { todayLessons: 0, evalsToGrade: 0 })).toBe("Aucun cours aujourd'hui.");
  });

  it('tells an educator about the register: a nursery has neither lessons nor tests', () => {
    expect(told('TEACHER', {}, 'KINDERGARTEN')).toBe("2 absences ou retards aujourd'hui.");
  });

  it('tells a parent what is new, then what is left to pay', () => {
    expect(told('PARENT', { pendingPayments: 1 })).toBe('3 nouvelles notes. 1 facture à régler.');
    expect(told('PARENT', { newGrades: 0, pendingPayments: 0 })).toBe('Tout est à jour.');
    expect(told('PARENT', { photosToday: 4, pendingPayments: 0 }, 'KINDERGARTEN')).toBe(
      "4 nouvelles photos aujourd'hui.",
    );
  });

  it('tells a parent of both sides of a mixed school, whichever their child is in', () => {
    const quiet = { newGrades: 0, photosToday: 0, pendingPayments: 0 };
    expect(told('PARENT', { ...quiet, photosToday: 4 }, 'MIXED')).toBe(
      "4 nouvelles photos aujourd'hui.",
    );
    expect(told('PARENT', { ...quiet, newGrades: 3, photosToday: 4 }, 'MIXED')).toBe(
      "3 nouvelles notes. 4 nouvelles photos aujourd'hui.",
    );
    expect(told('PARENT', quiet, 'MIXED')).toBe('Tout est à jour.');
  });

  it('tells an educator of a mixed school about the register: they have no lesson', () => {
    expect(told('TEACHER', { todayLessons: 0, evalsToGrade: 0 }, 'MIXED')).toBe(
      "2 absences ou retards aujourd'hui.",
    );
    expect(told('TEACHER', {}, 'MIXED')).toBe("5 cours aujourd'hui. 2 évaluations à noter.");
  });

  it('expects no register from a school that has no class or no pupil yet', () => {
    const newSchool = { attendanceTaken: false, overduePayments: 0 };
    for (const empty of [{ classesCount: 0 }, { totalStudents: 0 }]) {
      expect(told('SCHOOL_ADMIN', { ...newSchool, ...empty })).toBe('Aucune facture en retard.');
    }
  });

  it('says nothing of what is not known', () => {
    const nothing = anOverview({ today: SUNDAY });
    for (const role of ['SCHOOL_ADMIN', 'STAFF', 'TEACHER'] as const) {
      expect(
        dayInWords({ role, school: 'PRIMARY_SCHOOL' }, nothing, wordsFor('PRIMARY_SCHOOL')),
      ).toBeNull();
    }
  });
});
