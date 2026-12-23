import { dayRangeIn } from '@ecole-saas/shared';
import { type Prisma, UserRole } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { type DashboardScope, idsOf, pupilsIn } from '../dashboard-scope';
import type { DashboardOverviewDto } from '../dto/dashboard.dto';

type NurseryFigures = Pick<
  DashboardOverviewDto,
  'journalToday' | 'photosToday' | 'activitiesToday'
>;

/** The activities that concern this person: the same ones their list of activities shows. */
function concerning(scope: DashboardScope): Prisma.ActivityWhereInput[] | undefined {
  const { userId, classIds, children } = scope;
  if (children) {
    return [
      { participations: { some: { studentId: { in: idsOf(children) } } } },
      { classId: { in: children.flatMap(({ classId }) => classId ?? []) } },
      { classId: null, participations: { none: {} } },
    ];
  }
  if (classIds) {
    return [{ responsibleUserId: userId }, { classId: { in: classIds } }, { classId: null }];
  }
  return undefined;
}

export async function nurseryFigures(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<NurseryFigures> {
  const { tenantId, role, timeZone, today } = scope;
  // The staff opens neither the journal nor the activities.
  if (!scope.hasNursery || role === UserRole.STAFF) {
    return { journalToday: null, photosToday: null, activitiesToday: null };
  }
  const entries: Prisma.DailyLogEntryWhereInput = {
    tenantId,
    deletedAt: null,
    date: toDateColumn(today),
    student: pupilsIn(scope),
  };
  const { start, end } = dayRangeIn(timeZone, today);
  const [journalToday, photosToday, activitiesToday] = await Promise.all([
    prisma.dailyLogEntry.count({ where: entries }),
    prisma.dailyLogEntry.count({ where: { ...entries, photoUrl: { not: null } } }),
    prisma.activity.count({
      where: {
        tenantId,
        deletedAt: null,
        scheduledAt: { gte: start, lt: end },
        OR: concerning(scope),
      },
    }),
  ]);
  return { journalToday, photosToday, activitiesToday };
}
