import { BadRequestException, Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { SubmissionStatus, type HomeworkSubmission, type Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { compareByName } from '../students/student-name-search';
import { rosterOf } from '../students/student-roster';
import type { HomeworkWithSubmissionsDto, UpsertSubmissionDto } from './dto/homework.dto';
import { findHomework, turnOf } from './homework-access';
import { countSubmissions, toHomeworkDto, WITH_NAMES } from './homework.mapper';

type Answer = Pick<HomeworkSubmission, 'status' | 'feedback' | 'submittedAt'>;

/** What a submission becomes. A comment left out stays; the day is that of the first time. */
function answerOf(dto: UpsertSubmissionDto, stored: Answer | null, now: Date): Answer {
  const isHandedIn = dto.status !== SubmissionStatus.PENDING;
  return {
    status: dto.status,
    feedback:
      dto.feedback === undefined ? (stored?.feedback ?? null) : dto.feedback?.trim() || null,
    submittedAt: isHandedIn ? (stored?.submittedAt ?? now) : null,
  };
}

/** Follows, pupil by pupil, what a homework became. */
@Injectable()
export class HomeworkTrackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** A homework with the pupils of its class, and those who left it after handing something in. */
  async open(id: string, user: AuthenticatedUser): Promise<HomeworkWithSubmissionsDto> {
    const tenantId = schoolOf(user);
    const { classId } = await findHomework(this.prisma, user, id);
    const [row, counts, pupils] = await Promise.all([
      this.prisma.homework.findUniqueOrThrow({ where: { id, tenantId }, include: WITH_NAMES }),
      countSubmissions(this.prisma, tenantId, [id]),
      this.prisma.student.findMany({
        where: {
          OR: [
            rosterOf(tenantId, classId),
            { tenantId, deletedAt: null, homeworkSubmissions: { some: { homeworkId: id } } },
          ],
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          classId: true,
          homeworkSubmissions: { where: { homeworkId: id } },
        },
      }),
    ]);
    return {
      homework: toHomeworkDto(row, counts.get(id)),
      submissions: pupils.sort(compareByName).map((pupil) => {
        const [answer] = pupil.homeworkSubmissions;
        return {
          id: answer?.id ?? '',
          studentId: pupil.id,
          studentName: `${pupil.firstName} ${pupil.lastName}`,
          inClass: pupil.classId === classId,
          status: answer?.status ?? SubmissionStatus.PENDING,
          submittedAt: answer?.submittedAt ?? null,
          feedback: answer?.feedback ?? null,
        };
      }),
    };
  }

  async track(
    homeworkId: string,
    dto: UpsertSubmissionDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<HomeworkWithSubmissionsDto> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, turnOf(homeworkId));
      const { classId } = await findHomework(tx, user, homeworkId);
      const about = { tenantId, homeworkId, studentId: dto.studentId };
      const stored = await tx.homeworkSubmission.findFirst({
        where: { ...about, student: { deletedAt: null } },
      });
      const answer = answerOf(dto, stored, new Date());
      if (stored) {
        await tx.homeworkSubmission.update({ where: { id: stored.id, tenantId }, data: answer });
        await this.recordCorrection(tx, stored, answer, user, meta);
        return;
      }
      await this.assertInClass(tx, tenantId, classId, dto.studentId);
      await tx.homeworkSubmission.create({ data: { id: createId(), ...about, ...answer } });
    });
    return this.open(homeworkId, user);
  }

  private async assertInClass(
    tx: Prisma.TransactionClient,
    tenantId: string,
    classId: string,
    studentId: string,
  ): Promise<void> {
    const known = await tx.student.count({
      where: { ...rosterOf(tenantId, classId), id: studentId },
    });
    if (known === 0) {
      throw new BadRequestException({
        code: 'STUDENT_NOT_IN_CLASS',
        message: "Cet élève n'est pas dans la classe de ce devoir.",
      });
    }
  }

  private async recordCorrection(
    tx: Prisma.TransactionClient,
    stored: HomeworkSubmission,
    answer: Answer,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    const { fields, values } = describeChanges(stored, answer, {
      show: ['status'],
      hide: ['feedback'],
    });
    if (fields.length === 0) return;
    const { homeworkId, studentId } = stored;
    const event = {
      action: 'homework_submission.updated',
      resource: 'homework_submission',
      metadata: { homeworkId, studentId, fields, values },
    };
    await this.audit.record(event, user, meta, tx);
  }
}
