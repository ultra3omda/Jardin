import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { StudentStatus, type Class, type Prisma, type Student } from '@prisma/client';

import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';

type Db = Pick<Prisma.TransactionClient, 'class' | 'student'>;
type FamilyDb = Pick<Prisma.TransactionClient, 'parentStudent'>;

/** The school the caller works for. */
export function schoolOf(user: AuthenticatedUser): string {
  if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  return user.tenantId;
}

/** The pupils a class has today: neither those removed from the school nor its graduates. */
export function currentPupilsOf(tenantId: string, classId: string): Prisma.StudentWhereInput {
  return { tenantId, classId, status: StudentStatus.ACTIVE, deletedAt: null };
}

export type Child = Pick<Student, 'id' | 'classId' | 'firstName' | 'lastName'>;

/** The children of a parent who are still at the school, with their class. */
export async function childrenOf(
  db: FamilyDb,
  tenantId: string,
  parentUserId: string,
): Promise<Child[]> {
  const links = await db.parentStudent.findMany({
    where: { tenantId, parentUserId, student: { deletedAt: null } },
    select: { student: { select: { id: true, classId: true, firstName: true, lastName: true } } },
  });
  return links.map(({ student }) => student);
}

export async function findClassOfSchool(
  db: Db,
  tenantId: string,
  classId: string,
): Promise<Pick<Class, 'id' | 'name' | 'schoolYear'>> {
  const found = await db.class.findFirst({
    where: { id: classId, tenantId, deletedAt: null },
    select: { id: true, name: true, schoolYear: true },
  });
  if (!found) {
    throw new NotFoundException({
      code: 'CLASS_NOT_FOUND',
      message: 'Cette classe est introuvable.',
    });
  }
  return found;
}

/** Refuses the whole list when one id is not a pupil of the school. */
export async function assertPupilsOfSchool(
  db: Db,
  tenantId: string,
  studentIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(studentIds)];
  const known = await db.student.count({ where: { id: { in: ids }, tenantId, deletedAt: null } });
  if (known !== ids.length) {
    throw new BadRequestException({
      code: 'STUDENT_NOT_FOUND',
      message: "Un des élèves choisis est introuvable ou a quitté l'école.",
    });
  }
}
