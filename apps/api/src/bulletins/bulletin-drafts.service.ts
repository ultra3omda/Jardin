import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import { refuse } from '../evaluations/gradebook-refusals';
import { buildSnapshot, type BulletinSnapshot } from './bulletin-snapshot';

/** Printed when the pupil was in no known class that year. */
const NO_CLASS = '—';

/** Reads the gradebook as report cards. */
@Injectable()
export class BulletinDraftsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * What the card of each of these pupils would say today, in alphabetical
   * order. The same few queries for one pupil or for a class.
   */
  async forPupils(
    tenantId: string,
    gradePeriodId: string,
    studentIds: string[],
  ): Promise<BulletinSnapshot[]> {
    const period = await this.prisma.gradePeriod.findFirst({
      where: { id: gradePeriodId, tenantId },
      select: { id: true, name: true, schoolYear: true },
    });
    if (!period) throw refuse.periodNotFound();

    const [tenant, pupils, evaluations] = await Promise.all([
      this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
      this.prisma.student.findMany({
        where: { id: { in: studentIds }, tenantId, deletedAt: null },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          classroom: true,
          class: { select: { name: true, schoolYear: true } },
        },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
      }),
      this.gradedTests(tenantId, gradePeriodId, studentIds),
    ]);

    return pupils.map(({ class: today, classroom, ...pupil }) => {
      const own = evaluations
        .map((test) => ({ ...test, grades: test.grades.filter((g) => g.studentId === pupil.id) }))
        .filter((test) => test.grades.length > 0);
      // The class of that term is where the grades were given: today's may be next year's.
      const classOfTheTerm =
        own.at(-1)?.class.name ??
        (today && today.schoolYear !== period.schoolYear ? NO_CLASS : (today?.name ?? classroom));
      return buildSnapshot({
        student: { ...pupil, classroom: classOfTheTerm },
        period,
        schoolName: tenant?.name ?? 'École',
        evaluations: own,
      });
    });
  }

  /** The tests of the term where one of these pupils has a grade, whatever the class. */
  private gradedTests(tenantId: string, gradePeriodId: string, studentIds: string[]) {
    const studentId = { in: studentIds };
    return this.prisma.evaluation.findMany({
      where: { tenantId, gradePeriodId, grades: { some: { studentId } } },
      select: {
        title: true,
        date: true,
        maxScore: true,
        class: { select: { name: true } },
        subject: { select: { id: true, name: true, coefficient: true } },
        grades: { where: { studentId }, select: { studentId: true, score: true } },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
  }
}
