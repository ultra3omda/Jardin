import { Prisma } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import { HOMEROOM_TEACHER } from '../../classes/whole-class';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { findCurrentTerm } from '../../grade-periods/current-term';
import type { DashboardScope } from '../dashboard-scope';
import type { DashboardOverviewDto } from '../dto/dashboard.dto';

type TeachingFigures = Pick<DashboardOverviewDto, 'evalsToGrade' | 'todayLessons'>;

const SUNDAY = 7;

/** 1 is Monday, 7 is Sunday, as the timetable counts the days. */
const weekdayOf = (day: string): number => toDateColumn(day).getUTCDay() || SUNDAY;

/**
 * The tests of a teacher that were given and where a pupil of the class has no
 * grade: those they wrote, and those of what they teach in the class, one subject
 * or all of them. A raw query bypasses the tenant filter: the school is named here.
 */
async function testsToGrade(
  prisma: PrismaService,
  { tenantId, userId, today }: DashboardScope,
  classIds: readonly string[],
): Promise<number> {
  const term = classIds.length > 0 ? await findCurrentTerm(prisma, tenantId) : null;
  if (!term) return 0;
  const [found] = await prisma.$queryRaw<{ count: number }[]>`
    SELECT COUNT(*)::int AS "count"
    FROM "evaluations" e
    WHERE e."tenantId" = ${tenantId}
      AND e."gradePeriodId" = ${term.id}
      AND e."classId" IN (${Prisma.join([...classIds])})
      AND e."date" <= ${today}::date
      AND (
        e."createdById" = ${userId}
        OR EXISTS (
          SELECT 1 FROM "class_teachers" t
          JOIN "subjects" s
            ON s."id" = e."subjectId" AND t."subject" IN (s."name", ${HOMEROOM_TEACHER})
          WHERE t."classId" = e."classId" AND t."teacherUserId" = ${userId}
        )
      )
      AND EXISTS (
        SELECT 1 FROM "students" p
        WHERE p."tenantId" = ${tenantId} AND p."classId" = e."classId"
          AND p."status" = 'ACTIVE' AND p."deletedAt" IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM "grades" g
            WHERE g."evaluationId" = e."id" AND g."studentId" = p."id"
          )
      )`;
  return found?.count ?? 0;
}

/** What waits for a teacher; null for everyone else. */
export async function teachingFigures(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<TeachingFigures> {
  const { tenantId, userId, classIds, schoolYear, today } = scope;
  if (!classIds) return { evalsToGrade: null, todayLessons: null };
  const [evalsToGrade, todayLessons] = await Promise.all([
    scope.hasGrades ? testsToGrade(prisma, scope, classIds) : null,
    prisma.timeSlot.count({
      where: {
        tenantId,
        teacherUserId: userId,
        dayOfWeek: weekdayOf(today),
        class: { schoolYear, deletedAt: null },
      },
    }),
  ]);
  return { evalsToGrade, todayLessons };
}
