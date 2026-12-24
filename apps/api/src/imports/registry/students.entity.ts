import { STUDENT_IMPORT_FIELDS, type StudentImportField } from '@ecole-saas/shared';
import { UserRole } from '@prisma/client';

import type { PupilsEntity } from '../import-types';

/** What a pupil cannot be enrolled without. */
const REQUIRED: ReadonlySet<StudentImportField> = new Set<StudentImportField>([
  'firstName',
  'lastName',
  'dateOfBirth',
  'sex',
  'classroom',
  'parentEmail',
]);

/** Read and written by `StudentsBulkImportService`: a pupil is enrolled in one way only. */
export const STUDENTS_ENTITY: PupilsEntity = {
  kind: 'pupils',
  id: 'students',
  roles: [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN],
  // Held to by the service itself.
  maxRows: 1000,
  columns: STUDENT_IMPORT_FIELDS.map((key) => ({ key, required: REQUIRED.has(key) })),
};
