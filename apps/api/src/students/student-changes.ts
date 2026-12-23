import type { Student } from '@prisma/client';

import { normalizeEmail } from '../users/accounts/new-account';
import type { UpdateStudentDto } from './dto/student.dto';

/** The columns of a pupil's file that an update may write. */
export type StudentChanges = Partial<
  Omit<Student, 'id' | 'tenantId' | 'createdAt' | 'updatedAt' | 'deletedAt'>
>;

/**
 * What the audit trail keeps of an update: old and new values of what decides who
 * the child is, where they are and who answers for them. The rest is only named:
 * a medical note never leaves the file.
 */
export const STUDENT_TRACE_RULES = {
  show: ['firstName', 'lastName', 'dateOfBirth', 'classId', 'classroom', 'parentEmail', 'status'],
  hide: [
    'sex',
    'nationality',
    'enrollmentDate',
    'previousSchooling',
    'siblingsCount',
    'addressLine',
    'city',
    'postalCode',
    'country',
    'motherTongue',
    'medicalNotes',
    'photoUrl',
  ],
} as const satisfies { show: (keyof Student)[]; hide: (keyof Student)[] };

/** The fields sent by the form, ready to be written. The class is resolved apart. */
export function toStudentChanges(dto: UpdateStudentDto): StudentChanges {
  return {
    firstName: dto.firstName?.trim(),
    lastName: dto.lastName?.trim(),
    dateOfBirth: dto.dateOfBirth === undefined ? undefined : new Date(dto.dateOfBirth),
    sex: dto.sex,
    nationality: dto.nationality,
    enrollmentDate: dto.enrollmentDate === undefined ? undefined : new Date(dto.enrollmentDate),
    previousSchooling: dto.previousSchooling,
    parentEmail: dto.parentEmail === undefined ? undefined : normalizeEmail(dto.parentEmail),
    siblingsCount: dto.siblingsCount,
    addressLine: dto.addressLine,
    city: dto.city,
    postalCode: dto.postalCode,
    country: dto.country,
    motherTongue: dto.motherTongue,
    medicalNotes: dto.medicalNotes,
    photoUrl: dto.photoUrl,
  };
}
