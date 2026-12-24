import { Prisma, UserRole } from '@prisma/client';

import type { PrismaService } from '../../common/prisma/prisma.service';
import { AVERAGE_SCALE, roundAverage, weightedAverage } from '../../evaluations/averages';
import { findCurrentTerm } from '../../grade-periods/current-term';
import { CURRENT_STUDENT } from '../../students/student-roster';
import { type DashboardScope, idsOf } from '../dashboard-scope';
import type { DashboardOverviewDto, RecentGradeDto } from '../dto/dashboard.dto';
import { writtenDate } from '../written-date';

type GradeFigures = Pick<
  DashboardOverviewDto,
  'averageGrade' | 'averageTerm' | 'newGrades' | 'recentGrades'
>;

const DAY_MS = 86_400_000;
/** Grades received within this window count as new for a family. */
const NEW_GRADES_WINDOW_MS = 14 * DAY_MS;
const LATEST_GRADES = 5;

interface SubjectRow {
  coefficient: number;
  /** Mean of the scores of the subject, each as a share of what its test was marked out of. */
  share: number;
}

/**
 * One row per subject, whatever the number of grades. A raw query bypasses the
 * tenant filter: the school is named here.
 */
function sharesBySubject(
  prisma: PrismaService,
  { tenantId, classIds }: DashboardScope,
  gradePeriodId: string,
): Promise<SubjectRow[]> {
  const ofClasses = classIds ? Prisma.sql`AND c."id" IN (${Prisma.join(classIds)})` : Prisma.empty;
  return prisma.$queryRaw<SubjectRow[]>`
    SELECT s."coefficient", AVG(g."score" / e."maxScore") AS "share"
    FROM "grades" g
    JOIN "evaluations" e ON e."id" = g."evaluationId" AND e."tenantId" = ${tenantId}
    JOIN "subjects" s ON s."id" = e."subjectId"
    JOIN "classes" c ON c."id" = e."classId" AND c."deletedAt" IS NULL
    JOIN "students" p ON p."id" = g."studentId"
      AND p."status" = 'ACTIVE' AND p."deletedAt" IS NULL
    WHERE g."tenantId" = ${tenantId}
      AND e."gradePeriodId" = ${gradePeriodId}
      AND e."maxScore" > 0
      ${ofClasses}
    GROUP BY s."id", s."coefficient"`;
}

/**
 * The average of the current term, with the weights of the report cards. None is given while
 * the terms of the year are missing: the last term known is then one of the year before.
 */
async function termAverage(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<Pick<GradeFigures, 'averageGrade' | 'averageTerm'>> {
  const nobody = scope.children !== null || scope.classIds?.length === 0;
  const term = nobody ? null : await findCurrentTerm(prisma, scope.tenantId);
  if (term?.schoolYear !== scope.schoolYear) return { averageGrade: null, averageTerm: null };
  const subjects = await sharesBySubject(prisma, scope, term.id);
  const average = weightedAverage(
    subjects.map(({ coefficient, share }) => ({ coefficient, average: share * AVERAGE_SCALE })),
  );
  return { averageGrade: roundAverage(average), averageTerm: term.name };
}

function gradesOf(scope: DashboardScope): Prisma.GradeWhereInput {
  const { tenantId, schoolYear, classIds, children } = scope;
  return {
    tenantId,
    ...(children ? { studentId: { in: idsOf(children) } } : { student: CURRENT_STUDENT }),
    evaluation: {
      gradePeriod: { schoolYear },
      class: { deletedAt: null },
      ...(classIds ? { classId: { in: classIds } } : {}),
    },
  };
}

async function latestGrades(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<RecentGradeDto[]> {
  const rows = await prisma.grade.findMany({
    where: gradesOf(scope),
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: LATEST_GRADES,
    select: {
      score: true,
      createdAt: true,
      student: { select: { firstName: true, lastName: true } },
      evaluation: { select: { maxScore: true, subject: { select: { name: true } } } },
    },
  });
  return rows.map(({ score, createdAt, student, evaluation }) => ({
    studentName: `${student.firstName} ${student.lastName}`,
    subject: evaluation.subject.name,
    score,
    maxScore: evaluation.maxScore,
    date: writtenDate(createdAt, scope.timeZone),
  }));
}

export async function gradeFigures(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<GradeFigures> {
  if (!scope.hasGrades) {
    return { averageGrade: null, averageTerm: null, newGrades: null, recentGrades: [] };
  }
  const since = new Date(Date.now() - NEW_GRADES_WINDOW_MS);
  const [average, newGrades, recentGrades] = await Promise.all([
    termAverage(prisma, scope),
    scope.role === UserRole.PARENT
      ? prisma.grade.count({ where: { ...gradesOf(scope), createdAt: { gte: since } } })
      : null,
    latestGrades(prisma, scope),
  ]);
  return { ...average, newGrades, recentGrades };
}
