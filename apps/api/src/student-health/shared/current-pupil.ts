import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { CURRENT_STUDENT } from '../../students/student-roster';

/**
 * The pupil an entry is written for. Refuses an unknown id, a pupil of another
 * school and a pupil who left: nothing new can happen to them here. `among`
 * narrows the pupils down to those the caller may act for.
 */
export async function currentPupilOrThrow(
  db: Pick<Prisma.TransactionClient, 'student'>,
  tenantId: string,
  studentId: string,
  among: Prisma.StudentWhereInput = {},
): Promise<{ id: string; firstName: string; lastName: string }> {
  const pupil = await db.student.findFirst({
    where: { ...among, id: studentId, tenantId, ...CURRENT_STUDENT },
    select: { id: true, firstName: true, lastName: true },
  });
  if (!pupil) {
    throw new NotFoundException({
      code: 'STUDENT_NOT_FOUND',
      message: "Cet élève n'existe pas ou n'est plus dans l'établissement.",
    });
  }
  return pupil;
}
