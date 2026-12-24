import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole, type Homework, type Prisma } from '@prisma/client';

import { findClassOfSchool, schoolOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

type Db = Pick<
  Prisma.TransactionClient,
  'class' | 'classTeacher' | 'homework' | 'student' | 'subject'
>;

/** Homework goes with its class: once the class is deleted, nobody is asked for it any more. */
export const OF_LIVE_CLASS = { class: { deletedAt: null } } satisfies Prisma.HomeworkWhereInput;

function notClassTeacher(): ForbiddenException {
  return new ForbiddenException({
    code: 'NOT_CLASS_TEACHER',
    message: "Vous n'enseignez pas dans cette classe.",
  });
}

/** A teacher works with the homework of the classes they teach and with what they wrote. */
export function reachOf(user: AuthenticatedUser): Prisma.HomeworkWhereInput {
  if (user.role !== UserRole.TEACHER) return {};
  return {
    OR: [{ class: { teachers: { some: { teacherUserId: user.id } } } }, { createdById: user.id }],
  };
}

/** A homework within the reach of the caller. `among` says where to look for it. */
export async function findHomework(
  db: Db,
  user: AuthenticatedUser,
  id: string,
  among: Prisma.HomeworkWhereInput = OF_LIVE_CLASS,
): Promise<Homework> {
  const homework = await db.homework.findFirst({
    where: { ...among, id, tenantId: schoolOf(user), deletedAt: null },
    include: { class: { select: { teachers: { where: { teacherUserId: user.id } } } } },
  });
  if (!homework) {
    throw new NotFoundException({
      code: 'HOMEWORK_NOT_FOUND',
      message: 'Ce devoir est introuvable.',
    });
  }
  const isTheirs = homework.createdById === user.id || homework.class.teachers.length > 0;
  if (user.role === UserRole.TEACHER && !isTheirs) throw notClassTeacher();
  return homework;
}

/** Those who change the same homework, or what was handed in for it, wait for each other. */
export function turnOf(homeworkId: string): string {
  return `homework:${homeworkId}`;
}

/** Whether the caller may give homework to this class. */
export async function assertTeaches(
  db: Db,
  user: AuthenticatedUser,
  classId: string,
): Promise<void> {
  const tenantId = schoolOf(user);
  await findClassOfSchool(db, tenantId, classId);
  if (user.role !== UserRole.TEACHER) return;
  const teaches = await db.classTeacher.count({
    where: { tenantId, classId, teacherUserId: user.id },
  });
  if (teaches === 0) throw notClassTeacher();
}

export async function assertSubjectOfSchool(
  db: Db,
  tenantId: string,
  subjectId: string,
): Promise<void> {
  const known = await db.subject.count({ where: { id: subjectId, tenantId, deletedAt: null } });
  if (known === 0) {
    throw new NotFoundException({
      code: 'SUBJECT_NOT_FOUND',
      message: 'La matière choisie est introuvable. Choisissez-en une autre.',
    });
  }
}
