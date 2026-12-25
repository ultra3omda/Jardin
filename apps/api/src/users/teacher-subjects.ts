import { NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import type { TeacherSubjectDto } from './dto/staff.dto';

type Db = Pick<Prisma.TransactionClient, 'subject' | 'teacherSubject'>;

/** A teacher of a school: every query below names both. */
export interface TeacherRef {
  tenantId: string;
  teacherUserId: string;
}

/** Without the subjects deleted since: sent back with the form, they would block it. */
export async function subjectsOf(db: Db, teacher: TeacherRef): Promise<TeacherSubjectDto[]> {
  const rows = await db.teacherSubject.findMany({
    where: { ...teacher, subject: { deletedAt: null } },
    include: { subject: { select: { id: true, name: true, emoji: true } } },
    orderBy: { subject: { name: 'asc' } },
  });
  return rows.map(({ subject: { id, name, emoji } }) => ({ subjectId: id, name, emoji }));
}

/** Gives a teacher exactly these subjects. Answers what they had, or null when nothing changes. */
export async function replaceSubjects(
  db: Db,
  teacher: TeacherRef,
  subjectIds: readonly string[],
): Promise<{ before: string[]; after: string[] } | null> {
  const after = [...new Set(subjectIds)].sort();
  const found = await db.subject.count({
    where: { tenantId: teacher.tenantId, id: { in: after }, deletedAt: null },
  });
  if (found !== after.length) {
    throw new NotFoundException({
      code: 'SUBJECT_NOT_FOUND',
      message: "Une des matières n'existe plus. Rechargez la page.",
    });
  }

  const before = (await subjectsOf(db, teacher)).map(({ subjectId }) => subjectId).sort();
  if (before.join() === after.join()) return null;

  // Cheap: a teacher has a handful of subjects.
  await db.teacherSubject.deleteMany({ where: { ...teacher } });
  await db.teacherSubject.createMany({
    data: after.map((subjectId) => ({ id: createId(), ...teacher, subjectId })),
  });
  return { before, after };
}
