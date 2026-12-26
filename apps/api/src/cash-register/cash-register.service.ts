import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { CashSessionStatus } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { namesOf } from '../common/people/names-of';
import { PrismaService } from '../common/prisma/prisma.service';
import { type PageQueryDto, pageOf } from '../student-health/shared/list-page';
import { computeVariance } from './cash-register.util';
import type {
  AddMovementDto,
  CashMovementDto,
  CloseSessionDto,
  ClosureDetailDto,
  ClosureDto,
  ClosurePageDto,
  OpenSessionDto,
  OpenTillDto,
} from './dto/cash-session.dto';
import { addTillLine, findOpenTill, takeOpenTill, takeTill, TILL_NOT_FOUND } from './till';
import {
  describeClosure,
  describeClosures,
  describeOpenTill,
  expectedIn,
  movementsOf,
  toMovementResponse,
  totalsOf,
} from './till-response';

/**
 * The till of a school: opened, filled, counted and closed. One is open at a
 * time, and what a closing counts holds every line written before it.
 */
@Injectable()
export class CashRegisterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async open(
    user: AuthenticatedUser,
    dto: OpenSessionDto,
    meta: RequestMeta,
  ): Promise<OpenTillDto> {
    const tenantId = schoolOf(user);
    const till = await this.prisma.$transaction(async (tx) => {
      if (await takeOpenTill(tx, tenantId)) {
        throw new ConflictException({
          code: 'CASH_SESSION_ALREADY_OPEN',
          message: 'Une caisse est déjà ouverte.',
        });
      }
      const opened = await tx.cashRegisterSession.create({
        data: {
          id: createId(),
          tenantId,
          openedById: user.id,
          openingFloat: dto.openingFloat,
          notes: dto.notes,
          status: CashSessionStatus.OPEN,
        },
      });
      const metadata = { cashSessionId: opened.id, openingFloat: dto.openingFloat };
      const event = { action: 'cash_session.opened', resource: 'cash_session', metadata };
      await this.audit.record(event, user, meta, tx);
      return opened;
    });
    return describeOpenTill(this.prisma, till);
  }

  /** The open till with its lines, or null when none is open. */
  async current(user: AuthenticatedUser): Promise<OpenTillDto | null> {
    const till = await findOpenTill(this.prisma, schoolOf(user));
    return till && describeOpenTill(this.prisma, till);
  }

  async addMovement(
    user: AuthenticatedUser,
    sessionId: string,
    dto: AddMovementDto,
  ): Promise<CashMovementDto> {
    const tenantId = schoolOf(user);
    const line = await this.prisma.$transaction(async (tx) => {
      await takeTill(tx, tenantId, sessionId);
      const { kind, amount, label } = dto;
      return addTillLine(tx, {
        tenantId,
        sessionId,
        kind,
        amount,
        label: label.trim(),
        createdById: user.id,
      });
    });
    return toMovementResponse(line, await namesOf(this.prisma, tenantId, [user.id]));
  }

  /** Counts the till against its lines. A difference is only accepted with its reason. */
  async close(
    user: AuthenticatedUser,
    sessionId: string,
    dto: CloseSessionDto,
    meta: RequestMeta,
  ): Promise<ClosureDto> {
    const tenantId = schoolOf(user);
    const { countedAmount, notes } = dto;
    const closed = await this.prisma.$transaction(async (tx) => {
      const till = await takeTill(tx, tenantId, sessionId);
      const expectedAmount = expectedIn(till, await totalsOf(tx, till));
      const variance = computeVariance(expectedAmount, countedAmount);
      if (variance !== 0 && !notes) throw noteRequired(expectedAmount, variance);

      const metadata = {
        cashSessionId: sessionId,
        openedById: till.openedById,
        expectedAmount,
        countedAmount,
        variance,
      };
      const event = { action: 'cash_session.closed', resource: 'cash_session', metadata };
      await this.audit.record(event, user, meta, tx);
      return tx.cashRegisterSession.update({
        where: { id: sessionId },
        data: {
          status: CashSessionStatus.CLOSED,
          closedById: user.id,
          closedAt: new Date(),
          countedAmount,
          expectedAmount,
          variance,
          notes: [till.notes, notes].filter(Boolean).join('\n') || null,
        },
      });
    });
    return describeClosure(this.prisma, closed);
  }

  async closures(user: AuthenticatedUser, query: PageQueryDto): Promise<ClosurePageDto> {
    const tenantId = schoolOf(user);
    const { page, pageSize, skip } = pageOf(query);
    const where = { tenantId, status: CashSessionStatus.CLOSED };
    const [total, tills] = await Promise.all([
      this.prisma.cashRegisterSession.count({ where }),
      this.prisma.cashRegisterSession.findMany({
        where,
        orderBy: [{ closedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
    ]);
    return { items: await describeClosures(this.prisma, tenantId, tills), total, page, pageSize };
  }

  /** A closing with the lines of its day. */
  async closure(user: AuthenticatedUser, id: string): Promise<ClosureDetailDto> {
    const tenantId = schoolOf(user);
    const till = await this.prisma.cashRegisterSession.findFirst({
      where: { id, tenantId, status: CashSessionStatus.CLOSED },
    });
    if (!till) throw new NotFoundException(TILL_NOT_FOUND);
    const [closure, totals, movements] = await Promise.all([
      describeClosure(this.prisma, till),
      totalsOf(this.prisma, till),
      movementsOf(this.prisma, till),
    ]);
    return { ...closure, ...totals, movements };
  }
}

function noteRequired(expected: number, variance: number): BadRequestException {
  return new BadRequestException({
    code: 'VARIANCE_NOTE_REQUIRED',
    message: "Le montant compté n'est pas celui attendu : dites pourquoi dans la note.",
    expected,
    variance,
  });
}
