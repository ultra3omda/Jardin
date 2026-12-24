import { isUndeliverableEmail } from '@ecole-saas/shared';
import { type Prisma, type Student, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { StudentListItemDto, StudentResponseDto } from './dto/student-response.dto';

const CLASS_SUMMARY = { select: { id: true, name: true, level: true } } as const;

/** Everything a list may show. What is private is not even read from the database. */
export const STUDENT_LIST_SELECT = {
  id: true,
  tenantId: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  sex: true,
  classroom: true,
  classId: true,
  class: CLASS_SUMMARY,
  enrollmentDate: true,
  photoUrl: true,
  status: true,
  deletedAt: true,
  parentEmail: true,
} satisfies Prisma.StudentSelect;

/** Lot 3 — résumé de la classe rattachée joint à chaque fiche élève. */
export const STUDENT_FILE_INCLUDE = { class: CLASS_SUMMARY } satisfies Prisma.StudentInclude;

type StudentListRow = Prisma.StudentGetPayload<{ select: typeof STUDENT_LIST_SELECT }>;
type StudentFileRow = Prisma.StudentGetPayload<{ include: typeof STUDENT_FILE_INCLUDE }>;

/** What somebody may read of one pupil, beyond their name and their class. */
export interface FileAccess {
  /** Address, contact and previous schooling. */
  family: boolean;
  medicalNotes: boolean;
}

export const FULL_ACCESS: FileAccess = { family: true, medicalNotes: true };

/**
 * The direction, the staff and the child's parents read the whole file. A
 * teacher reads the medical notes of the pupils they teach — an allergy is a
 * safety matter — and nothing about where the family lives or how to reach it.
 */
export async function fileAccess(
  db: Pick<Prisma.TransactionClient, 'classTeacher'>,
  { classId, tenantId }: Pick<Student, 'classId' | 'tenantId'>,
  reader: AuthenticatedUser,
): Promise<FileAccess> {
  if (reader.role !== UserRole.TEACHER) return FULL_ACCESS;
  if (!classId) return { family: false, medicalNotes: false };

  const assignment = await db.classTeacher.findFirst({
    where: { tenantId, classId, teacherUserId: reader.id },
    select: { id: true },
  });
  return { family: false, medicalNotes: assignment !== null };
}

const READS_CONTACTS_IN_LISTS: readonly UserRole[] = [UserRole.SCHOOL_ADMIN, UserRole.STAFF];

export function toListItem(row: StudentListRow, reader: AuthenticatedUser): StudentListItemDto {
  const { parentEmail, ...summary } = toSummary(row);
  return READS_CONTACTS_IN_LISTS.includes(reader.role) ? { ...summary, parentEmail } : summary;
}

export function toFile(row: StudentFileRow, access: FileAccess): StudentResponseDto {
  const { parentEmail, ...summary } = toSummary(row);
  return {
    ...summary,
    nationality: row.nationality,
    siblingsCount: row.siblingsCount,
    motherTongue: row.motherTongue,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(access.family && {
      parentEmail,
      previousSchooling: row.previousSchooling,
      addressLine: row.addressLine,
      city: row.city,
      postalCode: row.postalCode,
      country: row.country,
    }),
    ...(access.medicalNotes && { medicalNotes: row.medicalNotes }),
  };
}

/** Empty when an import had to invent the address: nobody can be written to there. */
export const contactAddress = (address: string): string =>
  isUndeliverableEmail(address) ? '' : address;

function toSummary(row: StudentListRow): StudentListItemDto {
  return {
    id: row.id,
    tenantId: row.tenantId,
    firstName: row.firstName,
    lastName: row.lastName,
    dateOfBirth: row.dateOfBirth.toISOString().slice(0, 10),
    sex: row.sex,
    classroom: row.classroom,
    classId: row.classId,
    class: row.class && { id: row.class.id, name: row.class.name, level: row.class.level },
    enrollmentDate: row.enrollmentDate.toISOString().slice(0, 10),
    photoUrl: row.photoUrl,
    status: row.status,
    archivedAt: row.deletedAt?.toISOString() ?? null,
    parentEmail: contactAddress(row.parentEmail),
  };
}
