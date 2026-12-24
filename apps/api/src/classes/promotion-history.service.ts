import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma, StudentStatus } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { PastPromotionsDto, PromotionUndoneDto } from './dto/promotion.dto';
import { countPupils, GRADUATED, type PromotionMove } from './promotion-plan';
import {
  lockPromotions,
  PROMOTION_COMMITTED,
  PROMOTION_TRANSACTION,
  PROMOTION_UNDONE,
  type PromotionTrace,
  tracesSince,
} from './promotion-trace';

const LATEST = 20;

/** The promotions already done: who did them, and how to take one back. */
@Injectable()
export class PromotionHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(tenantId: string): Promise<PastPromotionsDto> {
    const logs = await this.prisma.classPromotionLog.findMany({
      where: { tenantId },
      orderBy: { executedAt: 'desc' },
      take: LATEST,
    });
    const oldest = logs.at(-1);
    if (!oldest) return { items: [] };

    const traces = await tracesSince(this.prisma, tenantId, oldest.executedAt);
    const authors = await this.prisma.user.findMany({
      where: { tenantId, id: { in: logs.map((log) => log.executedById) } },
      select: { id: true, firstName: true, lastName: true },
    });
    return {
      items: logs.map(({ id, fromYear, toYear, studentCount, executedAt, executedById }) => {
        const author = authors.find((user) => user.id === executedById);
        const undoneAt = find(traces, id, PROMOTION_UNDONE)?.createdAt ?? null;
        return {
          id,
          fromYear,
          toYear,
          studentCount,
          executedAt,
          executedBy: author ? { firstName: author.firstName, lastName: author.lastName } : null,
          undoneAt,
          canBeUndone: !undoneAt && find(traces, id, PROMOTION_COMMITTED) !== undefined,
        };
      }),
    };
  }

  /** Puts back the pupils who are still where the promotion left them. */
  async undo(
    tenantId: string,
    actor: AuthenticatedUser,
    logId: string,
    meta?: RequestMeta,
  ): Promise<PromotionUndoneDto> {
    return this.prisma.$transaction(async (tx) => {
      await lockPromotions(tx, tenantId);
      const { moves, promotionLogId } = await undoableOrThrow(tx, tenantId, logId);
      const formerClasses = await tx.class.findMany({
        where: { tenantId, id: { in: moves.map((move) => move.fromClassId) }, deletedAt: null },
        select: { id: true, name: true },
      });

      const undone: PromotionMove[] = [];
      for (const move of moves) {
        const former = formerClasses.find(({ id }) => id === move.fromClassId);
        if (!former) continue;
        const pupils = await tx.student.findMany({
          where: { tenantId, id: { in: move.studentIds }, deletedAt: null, ...placeAfter(move) },
          select: { id: true },
        });
        const studentIds = pupils.map(({ id }) => id);
        await tx.student.updateMany({
          where: { tenantId, id: { in: studentIds } },
          data: { classId: former.id, classroom: former.name, status: StudentStatus.ACTIVE },
        });
        undone.push({ fromClassId: move.to, to: former.id, studentIds });
      }

      await this.audit.record(
        {
          action: PROMOTION_UNDONE,
          resource: 'class',
          metadata: { promotionLogId, moves: undone.map((move) => ({ ...move })) },
        },
        actor,
        meta,
        tx,
      );
      const restored = countPupils(undone);
      return { restored, left: countPupils(moves) - restored };
    }, PROMOTION_TRANSACTION);
  }
}

function find(
  traces: readonly PromotionTrace[],
  logId: string,
  action: string,
): PromotionTrace | undefined {
  return traces.find((trace) => trace.promotionLogId === logId && trace.action === action);
}

/** Where a move put its pupils: whoever is elsewhere was moved again since. */
function placeAfter({ to }: PromotionMove): Prisma.StudentWhereInput {
  return to === GRADUATED
    ? { status: StudentStatus.ALUMNI, classId: null }
    : { status: StudentStatus.ACTIVE, classId: to };
}

async function undoableOrThrow(
  tx: Prisma.TransactionClient,
  tenantId: string,
  logId: string,
): Promise<PromotionTrace> {
  const log = await tx.classPromotionLog.findFirst({ where: { id: logId, tenantId } });
  if (!log) {
    throw new NotFoundException({
      code: 'PROMOTION_NOT_FOUND',
      message: "Ce passage de classe n'existe pas.",
    });
  }
  const traces = await tracesSince(tx, tenantId, log.executedAt);
  if (find(traces, logId, PROMOTION_UNDONE)) {
    throw new ConflictException({
      code: 'PROMOTION_ALREADY_UNDONE',
      message: 'Ce passage de classe a déjà été annulé.',
    });
  }
  const committed = find(traces, logId, PROMOTION_COMMITTED);
  if (committed) return committed;
  throw new ConflictException({
    code: 'PROMOTION_NOT_TRACED',
    message:
      'Ce passage date d’avant l’historique par élève : remettez les élèves dans leur classe depuis leur fiche.',
  });
}
