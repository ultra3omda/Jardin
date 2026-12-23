import { NotFoundException } from '@nestjs/common';
import { Prisma, StudentStatus } from '@prisma/client';

/** The pupils the school looks after today: neither removed nor gone. */
export const CURRENT_PUPIL = {
  deletedAt: null,
  status: StudentStatus.ACTIVE,
} as const satisfies Prisma.StudentWhereInput;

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
    where: { ...among, id: studentId, tenantId, ...CURRENT_PUPIL },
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
