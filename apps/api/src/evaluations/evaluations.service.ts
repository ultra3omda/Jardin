import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type {
  CreateEvaluationDto,
  EvaluationResponseDto,
  EvaluationWithGradesResponseDto,
  ListEvaluationsResponseDto,
  UpdateEvaluationDto,
} from './dto/evaluation.dto';
import { toEvaluationResponse, toGradeResponse } from './evaluation-responses';
import { editableEvaluation, isInCharge, schoolOf } from './gradebook-access';
import { refuse } from './gradebook-refusals';

@Injectable()
export class EvaluationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async createEvaluation(
    dto: CreateEvaluationDto,
    user: AuthenticatedUser,
  ): Promise<EvaluationResponseDto> {
    const tenantId = schoolOf(user);
    if (dto.maxScore <= 0) throw refuse.invalidScale();

    const [klass, subject, period] = await Promise.all([
      this.prisma.class.findFirst({
        where: { id: dto.classId, tenantId, deletedAt: null },
        select: { schoolYear: true },
      }),
      this.prisma.subject.findFirst({
        where: { id: dto.subjectId, tenantId, deletedAt: null },
        select: { id: true },
      }),
      this.prisma.gradePeriod.findFirst({
        where: { id: dto.gradePeriodId, tenantId },
        select: { schoolYear: true, isClosed: true },
      }),
    ]);
    if (!klass) throw refuse.classNotFound();
    if (!subject) throw refuse.subjectNotFound();
    if (!period) throw refuse.periodNotFound();
    if (!(await isInCharge(this.prisma, user, dto.classId))) throw refuse.notAssigned();
    if (period.isClosed) throw refuse.periodClosed();
    // The grade sheet of a class only offers the terms of its year: elsewhere the test is lost.
    if (period.schoolYear !== klass.schoolYear) {
      throw refuse.periodOfAnotherYear(klass.schoolYear, period.schoolYear);
    }

    const created = await this.prisma.evaluation.create({
      data: {
        id: createId(),
        tenantId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        gradePeriodId: dto.gradePeriodId,
        title: dto.title,
        date: new Date(dto.date),
        maxScore: dto.maxScore,
        createdById: user.id,
      },
    });
    return toEvaluationResponse(created);
  }

  async listEvaluations(
    user: AuthenticatedUser,
    filters: { classId?: string; gradePeriodId?: string; subjectId?: string },
  ): Promise<ListEvaluationsResponseDto> {
    const where: Prisma.EvaluationWhereInput = {
      tenantId: schoolOf(user),
      ...(filters.classId ? { classId: filters.classId } : {}),
      ...(filters.gradePeriodId ? { gradePeriodId: filters.gradePeriodId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.evaluation.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.evaluation.count({ where }),
    ]);
    return { items: items.map(toEvaluationResponse), total };
  }

  async getEvaluationWithGrades(
    id: string,
    user: AuthenticatedUser,
  ): Promise<EvaluationWithGradesResponseDto> {
    const evaluation = await this.prisma.evaluation.findFirst({
      where: { id, tenantId: schoolOf(user) },
      include: { grades: true },
    });
    if (!evaluation) throw refuse.evaluationNotFound();
    return {
      evaluation: toEvaluationResponse(evaluation),
      grades: evaluation.grades.map(toGradeResponse),
    };
  }

  /**
   * Changes the title, the date or the scale. The scale is final once a grade
   * exists: 14 out of 20 would silently become 14 out of 40.
   */
  async updateEvaluation(
    id: string,
    dto: UpdateEvaluationDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<EvaluationResponseDto> {
    const existing = await editableEvaluation(this.prisma, id, user);
    const wanted = {
      title: dto.title,
      date: dto.date === undefined ? undefined : new Date(dto.date),
      maxScore: dto.maxScore,
    };
    const changes = describeChanges(existing, wanted, { show: ['title', 'date', 'maxScore'] });
    if (changes.fields.length === 0) return toEvaluationResponse(existing);

    const updated = await this.prisma.$transaction(async (tx) => {
      const gradeCount = await tx.grade.count({
        where: { tenantId: existing.tenantId, evaluationId: id },
      });
      if (changes.fields.includes('maxScore') && gradeCount > 0) throw refuse.scaleInUse();
      const saved = await tx.evaluation.update({ where: { id }, data: wanted });
      await this.audit.record(
        {
          action: 'evaluation.updated',
          resource: 'evaluation',
          metadata: { evaluationId: id, classId: existing.classId, gradeCount, ...changes },
        },
        user,
        meta,
        tx,
      );
      return saved;
    });
    return toEvaluationResponse(updated);
  }

  /** Deletes a test with its grades, and keeps in the trail what is needed to enter them again. */
  async deleteEvaluation(
    id: string,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<void> {
    const existing = await editableEvaluation(this.prisma, id, user);
    await this.prisma.$transaction(async (tx) => {
      const grades = await tx.grade.findMany({
        where: { tenantId: existing.tenantId, evaluationId: id },
        select: { studentId: true, score: true },
      });
      await tx.evaluation.delete({ where: { id } });
      await this.audit.record(
        {
          action: 'evaluation.deleted',
          resource: 'evaluation',
          metadata: {
            evaluationId: id,
            title: existing.title,
            classId: existing.classId,
            subjectId: existing.subjectId,
            gradePeriodId: existing.gradePeriodId,
            date: existing.date.toISOString(),
            maxScore: existing.maxScore,
            gradeCount: grades.length,
            grades,
          },
        },
        user,
        meta,
        tx,
      );
    });
  }
}
