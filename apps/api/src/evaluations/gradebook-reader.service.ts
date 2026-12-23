import { currentPeriod } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';
import { type GradePeriod, type Prisma, StudentStatus, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { findCurrentTerm, schoolDay } from '../grade-periods/current-term';
import {
  DEFAULT_PAGE_SIZE,
  type EvaluationWithGradesResponseDto,
  type GradebookPupilDto,
  type GradeSheetDto,
  type ListEvaluationsQueryDto,
  type ListEvaluationsResponseDto,
  type NamedEvaluationDto,
  type SheetTermDto,
} from './dto/gradebook.dto';
import { toEvaluationResponse, toGradeResponse } from './evaluation-responses';
import { isInCharge, schoolOf } from './gradebook-access';
import { refuse } from './gradebook-refusals';

/** Marks of a pupil record that the office removed count nowhere. */
const LIVING_GRADES = { student: { deletedAt: null } } satisfies Prisma.GradeWhereInput;

const NAMES = {
  class: { select: { name: true } },
  subject: { select: { name: true, emoji: true } },
  gradePeriod: { select: { name: true, schoolYear: true, isClosed: true } },
  _count: { select: { grades: { where: LIVING_GRADES } } },
} satisfies Prisma.EvaluationInclude;

function toNamed(
  evaluation: Prisma.EvaluationGetPayload<{ include: typeof NAMES }>,
): NamedEvaluationDto {
  return {
    ...toEvaluationResponse(evaluation),
    className: evaluation.class.name,
    subjectName: evaluation.subject.name,
    subjectEmoji: evaluation.subject.emoji,
    gradePeriodName: evaluation.gradePeriod.name,
    schoolYear: evaluation.gradePeriod.schoolYear,
    isPeriodClosed: evaluation.gradePeriod.isClosed,
    gradeCount: evaluation._count.grades,
  };
}

const toSheetTerm = (term: GradePeriod): SheetTermDto => ({
  id: term.id,
  name: term.name,
  schoolYear: term.schoolYear,
  startDate: term.startDate,
  endDate: term.endDate,
  isClosed: term.isClosed,
});

/** What the school reads from the gradebook: the list of tests, a grade sheet, one test. */
@Injectable()
export class GradebookReaderService {
  constructor(private readonly prisma: PrismaService) {}

  /** One page of tests, of the current school year unless a class, a term or a year is asked for. */
  async list(
    user: AuthenticatedUser,
    query: ListEvaluationsQueryDto,
  ): Promise<ListEvaluationsResponseDto> {
    const tenantId = schoolOf(user);
    const { classId, gradePeriodId, subjectId, page = 1, pageSize = DEFAULT_PAGE_SIZE } = query;
    const schoolYear =
      query.schoolYear ??
      (classId || gradePeriodId
        ? undefined
        : (await findCurrentTerm(this.prisma, tenantId))?.schoolYear);
    const where: Prisma.EvaluationWhereInput = {
      tenantId,
      classId,
      gradePeriodId,
      subjectId,
      ...(schoolYear ? { gradePeriod: { schoolYear } } : {}),
      ...(user.role === UserRole.TEACHER
        ? { class: { teachers: { some: { teacherUserId: user.id } } } }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.evaluation.findMany({
        where,
        include: NAMES,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.evaluation.count({ where }),
    ]);
    return { items: items.map(toNamed), total, page, pageSize };
  }

  async detail(user: AuthenticatedUser, id: string): Promise<EvaluationWithGradesResponseDto> {
    const tenantId = schoolOf(user);
    const evaluation = await this.prisma.evaluation.findFirst({
      where: { id, tenantId },
      include: { ...NAMES, grades: { where: LIVING_GRADES } },
    });
    if (!evaluation) throw refuse.evaluationNotFound();
    const { classId, grades, gradePeriod } = evaluation;
    const [pupils, canEdit] = await Promise.all([
      this.roster(
        tenantId,
        classId,
        grades.map(({ studentId }) => studentId),
      ),
      this.canWrite(user, classId, gradePeriod),
    ]);
    return {
      evaluation: toNamed(evaluation),
      grades: grades.map(toGradeResponse),
      pupils,
      canEdit,
    };
  }

  /** The grade sheet of a class: its pupils, its tests of the term and every grade. */
  async sheet(
    user: AuthenticatedUser,
    classId: string,
    gradePeriodId?: string,
  ): Promise<GradeSheetDto> {
    const tenantId = schoolOf(user);
    const klass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId },
      select: { name: true, schoolYear: true },
    });
    if (!klass) throw refuse.classNotFound();
    const [periods, today] = await Promise.all([
      // Tests were once accepted in a term of another year: they must stay within reach.
      this.prisma.gradePeriod.findMany({
        where: {
          tenantId,
          OR: [{ schoolYear: klass.schoolYear }, { evaluations: { some: { classId } } }],
        },
        orderBy: { startDate: 'asc' },
      }),
      schoolDay(this.prisma, tenantId),
    ]);
    const ofTheYear = periods.filter(({ schoolYear }) => schoolYear === klass.schoolYear);
    const period = gradePeriodId
      ? periods.find(({ id }) => id === gradePeriodId)
      : (currentPeriod(ofTheYear, today) ?? periods.at(-1) ?? null);
    if (period === undefined) throw refuse.periodNotFound();

    const evaluations = period ? await this.testsOf(tenantId, classId, period.id) : [];
    const graded = evaluations.flatMap(({ grades }) => grades.map(({ studentId }) => studentId));
    const [pupils, canEdit] = await Promise.all([
      this.roster(tenantId, classId, graded),
      period ? this.canWrite(user, classId, period) : false,
    ]);
    return {
      classId,
      className: klass.name,
      schoolYear: klass.schoolYear,
      periods: periods.map(toSheetTerm),
      period: period && toSheetTerm(period),
      canEdit,
      pupils,
      evaluations: evaluations.map(({ subject, ...test }) => ({
        ...test,
        subjectName: subject.name,
        subjectEmoji: subject.emoji,
      })),
    };
  }

  private testsOf(tenantId: string, classId: string, gradePeriodId: string) {
    return this.prisma.evaluation.findMany({
      where: { tenantId, classId, gradePeriodId },
      select: {
        id: true,
        title: true,
        date: true,
        maxScore: true,
        subjectId: true,
        subject: { select: { name: true, emoji: true } },
        grades: { where: LIVING_GRADES, select: { studentId: true, score: true } },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /** The pupils of the class today, and those who left it with a grade: their marks stay readable. */
  private async roster(
    tenantId: string,
    classId: string,
    gradedIds: string[],
  ): Promise<GradebookPupilDto[]> {
    const pupils = await this.prisma.student.findMany({
      where: {
        tenantId,
        deletedAt: null,
        OR: [{ classId, status: StudentStatus.ACTIVE }, { id: { in: gradedIds } }],
      },
      select: { id: true, firstName: true, lastName: true, classId: true },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
    });
    return pupils.map(({ classId: currentClassId, ...pupil }) => ({
      ...pupil,
      leftClass: currentClassId !== classId,
    }));
  }

  private async canWrite(
    user: AuthenticatedUser,
    classId: string,
    term: { isClosed: boolean },
  ): Promise<boolean> {
    if (term.isClosed || user.role === UserRole.STAFF) return false;
    return isInCharge(this.prisma, user, classId);
  }
}
