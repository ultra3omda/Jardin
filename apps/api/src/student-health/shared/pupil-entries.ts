import { ForbiddenException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { compareByName, matchesName } from '../../students/student-name-search';
import { CURRENT_PUPIL } from './current-pupil';
import { pageOf, type PageDto, type PageQueryDto, type PupilListQueryDto } from './list-page';

/** What a list says of a pupil: never the whole row, which holds medical notes. */
export const PUPIL_NAME = {
  firstName: true,
  lastName: true,
} as const satisfies Prisma.StudentSelect;

export interface PupilName {
  firstName: string;
  lastName: string;
}

export const fullName = (pupil: PupilName): string => `${pupil.firstName} ${pupil.lastName}`;

interface PupilFilter {
  studentId?: { in: string[] };
  student?: typeof CURRENT_PUPIL;
}

/**
 * Whose entries a list gives. A parent only ever gets those of their own
 * children. Pupils who left are not listed any more; the school still reaches
 * the history of one of them by asking for their id.
 */
export async function pupilFilter(
  db: Pick<Prisma.TransactionClient, 'student' | 'parentStudent'>,
  user: AuthenticatedUser,
  query: Pick<PupilListQueryDto, 'studentId' | 'search'>,
): Promise<PupilFilter> {
  const tenantId = user.tenantId!;
  const { studentId } = query;
  const search = query.search?.trim();
  const isSought = (pupil: PupilName): boolean => !search || matchesName(fullName(pupil), search);

  if (user.role === UserRole.PARENT) {
    const links = await db.parentStudent.findMany({
      where: {
        tenantId,
        parentUserId: user.id,
        student: CURRENT_PUPIL,
        ...(studentId ? { studentId } : {}),
      },
      select: { studentId: true, student: { select: PUPIL_NAME } },
    });
    return {
      studentId: { in: links.filter((l) => isSought(l.student)).map((l) => l.studentId) },
    };
  }
  if (!search) return studentId ? { studentId: { in: [studentId] } } : { student: CURRENT_PUPIL };

  // Matched here rather than in SQL: ILIKE does not see through accents.
  const pupils = await db.student.findMany({
    where: { tenantId, ...(studentId ? { id: studentId } : CURRENT_PUPIL) },
    select: { id: true, ...PUPIL_NAME },
  });
  return { studentId: { in: pupils.filter(isSought).map((pupil) => pupil.id) } };
}

/** Refuses a parent who reads an entry of somebody else's child. */
export async function assertMayRead(
  db: Pick<Prisma.TransactionClient, 'parentStudent'>,
  user: AuthenticatedUser,
  studentId: string,
): Promise<void> {
  if (user.role !== UserRole.PARENT) return;
  const link = await db.parentStudent.findFirst({
    where: { tenantId: user.tenantId!, parentUserId: user.id, studentId },
    select: { id: true },
  });
  if (!link) throw new ForbiddenException({ code: 'STUDENT_NOT_OWNED_BY_PARENT' });
}

/**
 * One page of the entries, in the order of the names. Sorted here on the keys
 * alone, because the database sorts by byte ("Élyes" after "Zouari"); the
 * caller then reads the entries of the page.
 */
export function pageByName(
  keys: Array<{ id: string; student: PupilName }>,
  query: PageQueryDto,
): PageDto & { ids: string[] } {
  const { page, pageSize, skip } = pageOf(query);
  const ids = [...keys]
    .sort((a, b) => compareByName(a.student, b.student) || (a.id < b.id ? -1 : 1))
    .slice(skip, skip + pageSize)
    .map((key) => key.id);
  return { ids, total: keys.length, page, pageSize };
}

/** The rows read by id, back in the order of the page. */
export function inOrder<Row extends { id: string }>(ids: string[], rows: Row[]): Row[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
