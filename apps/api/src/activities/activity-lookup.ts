import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { compareByName } from '../students/student-name-search';
import type { ParticipationResponseDto } from './dto/activity.dto';

type Db = Pick<Prisma.TransactionClient, 'activity' | 'activityParticipation'>;

const WITH_REPORT = {
  report: true,
  class: { select: { deletedAt: true } },
} satisfies Prisma.ActivityInclude;

export type ActivityWithReport = Prisma.ActivityGetPayload<{ include: typeof WITH_REPORT }>;

/** Those who left the school take part in nothing any more. */
export const STILL_AT_SCHOOL = {
  student: { deletedAt: null },
} satisfies Prisma.ActivityParticipationWhereInput;

export async function findActivity(
  db: Db,
  tenantId: string,
  id: string,
): Promise<ActivityWithReport> {
  const activity = await db.activity.findFirst({
    where: { id, tenantId, deletedAt: null },
    include: WITH_REPORT,
  });
  if (!activity) {
    throw new NotFoundException({
      code: 'ACTIVITY_NOT_FOUND',
      message: 'Cette activité est introuvable.',
    });
  }
  return activity;
}

/** Who takes part in an activity, by name. */
export async function participantsOf(
  db: Db,
  tenantId: string,
  activityId: string,
): Promise<ParticipationResponseDto[]> {
  const rows = await db.activityParticipation.findMany({
    where: { tenantId, activityId, ...STILL_AT_SCHOOL },
    include: { student: { select: { firstName: true, lastName: true } } },
  });
  return rows
    .sort((a, b) => compareByName(a.student, b.student))
    .map(({ id, studentId, student }) => ({
      id,
      studentId,
      studentName: `${student.firstName} ${student.lastName}`,
    }));
}
