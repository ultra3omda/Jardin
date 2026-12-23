import { BadRequestException, NotFoundException } from '@nestjs/common';
import { type Prisma, UserRole } from '@prisma/client';

export const TEACHER_NOT_FOUND = {
  code: 'TEACHER_NOT_FOUND',
  message: "Cet enseignant n'existe pas ou son compte est fermé.",
};

/** The person given a class or a lesson must be teaching in this school today. */
export async function teacherOrThrow(
  db: Pick<Prisma.TransactionClient, 'user'>,
  tenantId: string,
  id: string,
): Promise<void> {
  const account = await db.user.findFirst({
    where: { id, tenantId, deletedAt: null },
    select: { role: true },
  });
  if (!account) throw new NotFoundException(TEACHER_NOT_FOUND);
  if (account.role !== UserRole.TEACHER) {
    throw new BadRequestException({
      code: 'USER_NOT_TEACHER_ROLE',
      message: "Ce compte n'est pas celui d'un enseignant.",
    });
  }
}
