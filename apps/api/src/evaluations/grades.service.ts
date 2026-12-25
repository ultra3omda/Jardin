import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Evaluation, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type { GradeResponseDto, UpsertGradeDto } from './dto/evaluation.dto';
import { toGradeResponse } from './evaluation-responses';
import { editableEvaluation, schoolOf } from './gradebook-access';
import { refuse } from './gradebook-refusals';

/** What is recorded about a grade: whose, on which test, and the mark before and after. */
function traceOf(
  evaluation: Evaluation,
  studentId: string,
  from: number | null,
  to: number | null,
): Prisma.InputJsonObject {
  const { values } = describeChanges({ score: from }, { score: to }, { show: ['score'] });
  return { evaluationId: evaluation.id, studentId, maxScore: evaluation.maxScore, values };
}

@Injectable()
export class GradesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly tenantContext: TenantContextService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Saves the grade of one pupil; the same grade again writes nothing and tells nobody. */
  async save(
    evaluationId: string,
    { studentId, score }: UpsertGradeDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<GradeResponseDto> {
    const tenantId = schoolOf(user);
    const evaluation = await editableEvaluation(this.prisma, evaluationId, user);
    if (score < 0 || score > evaluation.maxScore) throw refuse.scoreOutOfRange(evaluation.maxScore);

    const [pupil, existing] = await Promise.all([
      this.prisma.student.findFirst({
        where: { id: studentId, tenantId, deletedAt: null },
        select: { classId: true },
      }),
      this.prisma.grade.findFirst({ where: { tenantId, evaluationId, studentId } }),
    ]);
    if (!pupil) throw refuse.studentNotFound();
    // A pupil who has changed class since keeps their grade, and it can still be corrected.
    if (!existing && pupil.classId !== evaluation.classId) throw refuse.studentNotInClass();
    if (existing?.score === score) return toGradeResponse(existing);

    const saved = await this.prisma.$transaction(async (tx) => {
      const grade = await tx.grade.upsert({
        where: { unique_grade_per_eval_student: { evaluationId, studentId } },
        create: { id: createId(), tenantId, evaluationId, studentId, score },
        update: { score },
      });
      await this.audit.record(
        {
          action: existing ? 'grade.updated' : 'grade.created',
          resource: 'grade',
          metadata: traceOf(evaluation, studentId, existing?.score ?? null, score),
        },
        user,
        meta,
        tx,
      );
      return grade;
    });
    // Once the grade is committed: a notification never delays or cancels it.
    this.tenantContext.runDetached(() =>
      this.notifyParents(tenantId, evaluation, studentId, existing !== null),
    );
    return toGradeResponse(saved);
  }

  async remove(
    evaluationId: string,
    studentId: string,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<void> {
    const tenantId = schoolOf(user);
    const evaluation = await editableEvaluation(this.prisma, evaluationId, user);
    const existing = await this.prisma.grade.findFirst({
      where: { tenantId, evaluationId, studentId },
    });
    if (!existing) throw refuse.gradeNotFound();
    await this.prisma.$transaction(async (tx) => {
      await tx.grade.delete({ where: { id: existing.id } });
      await this.audit.record(
        {
          action: 'grade.deleted',
          resource: 'grade',
          metadata: traceOf(evaluation, studentId, existing.score, null),
        },
        user,
        meta,
        tx,
      );
    });
  }

  private async notifyParents(
    tenantId: string,
    evaluation: Pick<Evaluation, 'subjectId' | 'gradePeriodId'>,
    studentId: string,
    isCorrection: boolean,
  ): Promise<void> {
    const parents = await this.prisma.parentStudent.findMany({
      where: { tenantId, studentId },
      select: { parentUserId: true },
    });
    if (parents.length === 0) return;
    const [student, subject, period] = await Promise.all([
      this.prisma.student.findFirst({
        where: { id: studentId, tenantId },
        select: { firstName: true, lastName: true },
      }),
      this.prisma.subject.findFirst({
        where: { id: evaluation.subjectId, tenantId },
        select: { name: true },
      }),
      this.prisma.gradePeriod.findFirst({
        where: { id: evaluation.gradePeriodId, tenantId },
        select: { name: true },
      }),
    ]);
    if (!student || !subject) return;
    const studentName = `${student.firstName} ${student.lastName}`.trim();
    await Promise.allSettled(
      parents.map(({ parentUserId }) =>
        this.fanout.fanoutGrade(
          tenantId,
          parentUserId,
          studentName,
          subject.name,
          period?.name,
          isCorrection,
        ),
      ),
    );
  }
}
