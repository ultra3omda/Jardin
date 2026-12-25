import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Class, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import type { OpenBalanceChoice } from '../billing/fees/dto/open-balance.dto';
import { settleOpenBalance } from '../billing/fees/leaving-balance';
import { giveBackFees } from '../billing/fees/returning-fees';
import { schoolYearToday } from '../classes/class-lookup';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { RestoredStudentDto } from './dto/student-response.dto';
import { NO_CLASS } from './student-changes';
import { FULL_ACCESS, STUDENT_FILE_INCLUDE, toFile } from './student-file';
import { rosterOf } from './student-roster';
import { STUDENT_NOT_FOUND } from './student-visibility';

const ARCHIVED = 'student.deleted';

/** Takes a pupil out of every list, and brings them back: nothing is ever erased. */
@Injectable()
export class StudentArchiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /**
   * `openBalance` says what becomes of what the pupil owes: refused without it when there is
   * some. The pupil goes first: whoever is giving them a fee is waited for, then counted.
   */
  async archive(
    id: string,
    author: AuthenticatedUser,
    meta: RequestMeta = {},
    openBalance?: OpenBalanceChoice,
  ): Promise<void> {
    const tenantId = schoolOf(author);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.student.updateMany({
        where: { id, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (count === 0) throw new NotFoundException(STUDENT_NOT_FOUND);
      const owed = await settleOpenBalance(tx, { tenantId, studentId: id, choice: openBalance });
      const trace = {
        action: ARCHIVED,
        resource: 'student',
        metadata: { studentId: id, ...(owed && { openBalance, ...owed }) },
      };
      await this.audit.record(trace, author, meta, tx);
    });
  }

  /**
   * Brings an archived pupil back, with everything that was theirs, the instalments that the
   * archiving had cancelled too. Only a class that was deleted, or that everybody has left for
   * the next year, cannot be given back.
   */
  async restore(
    id: string,
    author: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<RestoredStudentDto> {
    const tenantId = schoolOf(author);
    const archived = await this.prisma.student.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
      select: { class: { select: { id: true, deletedAt: true, schoolYear: true } } },
    });
    if (!archived) throw notArchived();

    const isClassOver = archived.class !== null && (await this.isOver(tenantId, archived.class));
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.student.updateMany({
        where: { id, tenantId, deletedAt: { not: null } },
        data: { deletedAt: null, ...(isClassOver ? NO_CLASS : {}) },
      });
      if (count === 0) throw notArchived();
      const owedAgain = await giveBackFees(tx, tenantId, await lastArchiving(tx, tenantId, id));
      const trace = {
        action: 'student.restored',
        resource: 'student',
        metadata: {
          studentId: id,
          ...(owedAgain && { owedAgain: { count: owedAgain.count, amount: owedAgain.amount } }),
        },
      };
      await this.audit.record(trace, author, meta, tx);
      const restored = await tx.student.findFirstOrThrow({
        where: { id, tenantId },
        include: STUDENT_FILE_INCLUDE,
      });
      return { ...toFile(restored, FULL_ACCESS), owedAgain };
    });
  }

  /** In August, a class of the year before still has its pupils until they are moved up. */
  private async isOver(
    tenantId: string,
    { id: classId, deletedAt, schoolYear }: Pick<Class, 'id' | 'deletedAt' | 'schoolYear'>,
  ): Promise<boolean> {
    if (deletedAt) return true;
    if (schoolYear >= (await schoolYearToday(this.prisma, tenantId))) return false;
    return (await this.prisma.student.count({ where: rosterOf(tenantId, classId) })) === 0;
  }
}

/** What the journal says of the last time that this pupil was archived. */
async function lastArchiving(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
): Promise<Prisma.JsonValue | undefined> {
  const trace = await tx.auditLog.findFirst({
    where: { tenantId, action: ARCHIVED, metadata: { path: ['studentId'], equals: studentId } },
    orderBy: { createdAt: 'desc' },
    select: { metadata: true },
  });
  return trace?.metadata;
}

const notArchived = () =>
  new NotFoundException({
    code: 'STUDENT_NOT_FOUND',
    message: "Cet élève n'est pas dans les archives.",
  });

function schoolOf({ tenantId }: AuthenticatedUser): string {
  if (!tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  return tenantId;
}
