import { Sex, StudentStatus, UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { FULL_ACCESS, toFile, toListItem } from './student-file';

const DAY = new Date('2026-09-01');
const row = (parentEmail: string) => ({
  id: 'lina',
  tenantId: 't1',
  externalRef: null,
  firstName: 'Lina',
  lastName: 'Gharbi',
  dateOfBirth: DAY,
  sex: Sex.F,
  nationality: null,
  motherTongue: null,
  siblingsCount: 0,
  classroom: 'CP-A',
  classId: null,
  class: null,
  enrollmentDate: DAY,
  previousSchooling: null,
  photoUrl: null,
  status: StudentStatus.ACTIVE,
  parentEmail,
  addressLine: null,
  city: null,
  postalCode: null,
  country: null,
  medicalNotes: null,
  createdAt: DAY,
  updatedAt: DAY,
  deletedAt: null,
});
const DIRECTION = { id: 'd1', email: 'd@ecole.test', role: UserRole.SCHOOL_ADMIN, tenantId: 't1' };

describe('The contact address of a pupil', () => {
  it('is the one on the file', () => {
    expect(toFile(row('leila@famille.test'), FULL_ACCESS).parentEmail).toBe('leila@famille.test');
    expect(toListItem(row('leila@famille.test'), DIRECTION).parentEmail).toBe('leila@famille.test');
  });

  it('is empty when an import had to invent it: nobody can write there', () => {
    expect(toFile(row('parent-7f3a@import.invalid'), FULL_ACCESS).parentEmail).toBe('');
    expect(toListItem(row('parent-0000@import.klasso.tn'), DIRECTION).parentEmail).toBe('');
  });
});
