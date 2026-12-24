import { type Prisma, type Student, StudentStatus } from '@prisma/client';

import { classNamedOrThrow, classOrThrow } from '../classes/class-lookup';
import { normalizeEmail } from '../users/accounts/new-account';
import type { CreateStudentDto, UpdateStudentDto } from './dto/student.dto';

/** The columns of a pupil's file that an update may write. */
export type StudentChanges = Partial<
  Omit<Student, 'id' | 'tenantId' | 'createdAt' | 'updatedAt' | 'deletedAt'>
>;

/** A pupil belongs to a class by `classId`; `classroom` is the copy of its name. */
export type ClassPlacement = Pick<Student, 'classId' | 'classroom'>;

export const NO_CLASS: ClassPlacement = { classId: null, classroom: '' };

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

/** A blank text is no text; `undefined` still means "not sent". */
function textOrNull(value: string | null | undefined): string | null | undefined {
  return value === undefined ? undefined : value?.trim() || null;
}

/** The fields a file can do without, as the form sent them. */
export function toOptionalFields(dto: Partial<CreateStudentDto>) {
  return {
    nationality: textOrNull(dto.nationality),
    previousSchooling: textOrNull(dto.previousSchooling),
    addressLine: textOrNull(dto.addressLine),
    city: textOrNull(dto.city),
    postalCode: textOrNull(dto.postalCode),
    country: textOrNull(dto.country),
    motherTongue: textOrNull(dto.motherTongue),
    medicalNotes: textOrNull(dto.medicalNotes),
  } satisfies StudentChanges;
}

/** The fields sent by the form, ready to be written. The class is resolved apart. */
export function toStudentChanges(dto: UpdateStudentDto): StudentChanges {
  return {
    ...toOptionalFields(dto),
    photoUrl: textOrNull(dto.photoUrl),
    firstName: dto.firstName?.trim(),
    lastName: dto.lastName?.trim(),
    dateOfBirth: dto.dateOfBirth === undefined ? undefined : new Date(dto.dateOfBirth),
    sex: dto.sex,
    enrollmentDate: dto.enrollmentDate === undefined ? undefined : new Date(dto.enrollmentDate),
    parentEmail: dto.parentEmail === undefined ? undefined : normalizeEmail(dto.parentEmail),
    siblingsCount: dto.siblingsCount,
    status: dto.status,
  };
}

/** The class named by a form, by id or, failing that, by name in the current year. */
export async function resolvePlacement(
  db: Prisma.TransactionClient,
  tenantId: string,
  { classId, classroom }: Pick<CreateStudentDto, 'classId' | 'classroom'>,
): Promise<ClassPlacement | null> {
  if (classId) return toPlacement(await classOrThrow(db, tenantId, classId));
  if (classroom?.trim()) return toPlacement(await classNamedOrThrow(db, tenantId, classroom));
  return null;
}

/**
 * Where an update puts the pupil. The name sent back unchanged is not a request:
 * it would enrol again a pupil who left, in the new class of that name.
 */
export async function resolveMove(
  db: Prisma.TransactionClient,
  pupil: Student,
  { classId, classroom, status }: UpdateStudentDto,
): Promise<StudentChanges> {
  if (classId === null || classId === '' || status === StudentStatus.ALUMNI) return NO_CLASS;

  const isNewName = classroom !== undefined && classroom.trim() !== pupil.classroom;
  if (!classId && !isNewName) return {};

  const placement = await resolvePlacement(db, pupil.tenantId, { classId, classroom });
  // Whoever has a class is in the school: this is how somebody who left comes back.
  return placement ? { ...placement, status: StudentStatus.ACTIVE } : {};
}

function toPlacement({ id, name }: { id: string; name: string }): ClassPlacement {
  return { classId: id, classroom: name };
}
