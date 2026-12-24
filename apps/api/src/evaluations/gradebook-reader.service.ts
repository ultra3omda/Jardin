import { Injectable } from '@nestjs/common';
import { type Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { findCurrentTerm } from '../grade-periods/current-term';
import { classInTerm, pupilsOfClass } from './class-in-term';
import {
  DEFAULT_PAGE_SIZE,
  type EvaluationWithGradesResponseDto,
  type GradeSheetDto,
  type ListEvaluationsQueryDto,
  type ListEvaluationsResponseDto,
  type NamedEvaluationDto,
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
      class: {
        deletedAt: null,
        ...(user.role === UserRole.TEACHER
          ? { teachers: { some: { teacherUserId: user.id } } }
          : {}),
      },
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
      pupilsOfClass(this.prisma, tenantId, classId, { id }),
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
    const { klass, periods, period } = await classInTerm(
      this.prisma,
      tenantId,
      classId,
      gradePeriodId,
    );
    const inTerm = { gradePeriodId: period?.id };
    const [evaluations, pupils, canEdit] = await Promise.all([
      period ? this.testsOf(tenantId, classId, period.id) : [],
      pupilsOfClass(this.prisma, tenantId, classId, inTerm),
      period ? this.canWrite(user, classId, period) : false,
    ]);
    return {
      classId,
      className: klass.name,
      schoolYear: klass.schoolYear,
      periods,
      period,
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

  private async canWrite(
    user: AuthenticatedUser,
    classId: string,
    term: { isClosed: boolean },
  ): Promise<boolean> {
    if (term.isClosed || user.role === UserRole.STAFF) return false;
    return isInCharge(this.prisma, user, classId);
  }
}
