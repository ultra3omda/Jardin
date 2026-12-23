import { currentPeriod } from '@ecole-saas/shared';
import { type GradePeriod, type Prisma, StudentStatus } from '@prisma/client';

import type { PrismaService } from '../common/prisma/prisma.service';
import { schoolDay } from '../grade-periods/current-term';
import type { GradebookPupilDto, SheetTermDto } from './dto/gradebook.dto';
import { refuse } from './gradebook-refusals';

export interface ClassInTerm {
  klass: { id: string; name: string; schoolYear: string };
  /** The terms this class can be looked at in, in order. */
  periods: SheetTermDto[];
  /** The term asked for, otherwise the current one of the class's year; null when there is none. */
  period: SheetTermDto | null;
}

const toSheetTerm = (term: GradePeriod): SheetTermDto => ({
  id: term.id,
  name: term.name,
  schoolYear: term.schoolYear,
  startDate: term.startDate,
  endDate: term.endDate,
  isClosed: term.isClosed,
});

export async function classInTerm(
  prisma: Pick<PrismaService, 'class' | 'gradePeriod' | 'tenant'>,
  tenantId: string,
  classId: string,
  gradePeriodId?: string,
): Promise<ClassInTerm> {
  const klass = await prisma.class.findFirst({
    where: { id: classId, tenantId },
    select: { id: true, name: true, schoolYear: true },
  });
  if (!klass) throw refuse.classNotFound();
  const [terms, today] = await Promise.all([
    // Tests were once accepted in a term of another year: they must stay within reach.
    prisma.gradePeriod.findMany({
      where: {
        tenantId,
        OR: [{ schoolYear: klass.schoolYear }, { evaluations: { some: { classId } } }],
      },
      orderBy: { startDate: 'asc' },
    }),
    schoolDay(prisma, tenantId),
  ]);
  const periods = terms.map(toSheetTerm);
  const ofTheYear = periods.filter(({ schoolYear }) => schoolYear === klass.schoolYear);
  const period = gradePeriodId
    ? periods.find(({ id }) => id === gradePeriodId)
    : (currentPeriod(ofTheYear, today) ?? periods.at(-1) ?? null);
  if (period === undefined) throw refuse.periodNotFound();
  return { klass, periods, period };
}

/**
 * The pupils of a class today, and those who left it with a grade in one of
 * these tests: once the class has moved up, they are the only trace of who was
 * in it. By id only: class names come back every year.
 */
export async function pupilsOfClass(
  prisma: Pick<PrismaService, 'student'>,
  tenantId: string,
  classId: string,
  tests: Prisma.EvaluationWhereInput,
): Promise<GradebookPupilDto[]> {
  const pupils = await prisma.student.findMany({
    where: {
      tenantId,
      deletedAt: null,
      OR: [
        { classId, status: StudentStatus.ACTIVE },
        { grades: { some: { evaluation: { ...tests, classId } } } },
      ],
    },
    select: { id: true, firstName: true, lastName: true, classId: true },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
  });
  return pupils.map(({ classId: currentClassId, ...pupil }) => ({
    ...pupil,
    leftClass: currentClassId !== classId,
  }));
}
