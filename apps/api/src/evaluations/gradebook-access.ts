import { type Evaluation, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { PrismaService } from '../common/prisma/prisma.service';
import { refuse } from './gradebook-refusals';

export function schoolOf(user: AuthenticatedUser): string {
  if (!user.tenantId) throw refuse.noSchool();
  return user.tenantId;
}

/** Teachers write only in the gradebook of the classes they are assigned to. */
export async function isInCharge(
  prisma: Pick<PrismaService, 'classTeacher'>,
  user: AuthenticatedUser,
  classId: string,
): Promise<boolean> {
  if (user.role !== UserRole.TEACHER) return true;
  const assignment = await prisma.classTeacher.findFirst({
    where: { classId, teacherUserId: user.id, tenantId: schoolOf(user) },
    select: { id: true },
  });
  return assignment !== null;
}

/**
 * The evaluation, when this person may change it or its grades: a closed term is
 * final for everyone, the direction included, until it is reopened.
 */
export async function editableEvaluation(
  prisma: Pick<PrismaService, 'classTeacher' | 'evaluation'>,
  id: string,
  user: AuthenticatedUser,
): Promise<Evaluation> {
  const found = await prisma.evaluation.findFirst({
    where: { id, tenantId: schoolOf(user) },
    include: { gradePeriod: { select: { isClosed: true } } },
  });
  if (!found) throw refuse.evaluationNotFound();
  if (!(await isInCharge(prisma, user, found.classId))) throw refuse.notAssigned();
  const { gradePeriod, ...evaluation } = found;
  if (gradePeriod.isClosed) throw refuse.periodClosed();
  return evaluation;
}
