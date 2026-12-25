import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InfirmaryOutcome, Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { errorKind } from '../common/logger/error-kind';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type {
  CreateInfirmaryVisitDto,
  InfirmaryVisitResponseDto,
  ListInfirmaryVisitsQueryDto,
  ListInfirmaryVisitsResponseDto,
  SavedInfirmaryVisitResponseDto,
  UpdateInfirmaryVisitDto,
} from './dto/infirmary-visit.dto';
import { currentPupilOrThrow } from './shared/current-pupil';
import { changedFields, healthEvent } from './shared/entry-trace';
import { pageOf } from './shared/list-page';
import { assertMayRead, fullName, PUPIL_NAME, pupilFilter } from './shared/pupil-entries';

const WITH_PUPIL = { student: { select: PUPIL_NAME } } as const;

type Row = Prisma.InfirmaryVisitGetPayload<{ include: typeof WITH_PUPIL }>;

/** Outcomes the parents are told about. */
type OutcomeToTell = 'SENT_HOME' | 'EMERGENCY';
const isToBeTold = (outcome: InfirmaryOutcome): outcome is OutcomeToTell =>
  outcome === InfirmaryOutcome.SENT_HOME || outcome === InfirmaryOutcome.EMERGENCY;

@Injectable()
export class InfirmaryVisitsService {
  private readonly logger = new Logger(InfirmaryVisitsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly tenantContext: TenantContextService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListInfirmaryVisitsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListInfirmaryVisitsResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const where: Prisma.InfirmaryVisitWhereInput = {
      tenantId: user.tenantId,
      deletedAt: null,
      ...(await pupilFilter(this.prisma, user, query)),
    };
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.infirmaryVisit.findMany({
        where,
        include: WITH_PUPIL,
        orderBy: [{ visitedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.infirmaryVisit.count({ where }),
    ]);
    return { items: rows.map((r) => this.toResponse(r)), total, page, pageSize };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<InfirmaryVisitResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.infirmaryVisit.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!row) throw new NotFoundException({ code: 'INFIRMARY_VISIT_NOT_FOUND' });
    await assertMayRead(this.prisma, user, row.studentId);
    return this.toResponse(row);
  }

  async create(
    dto: CreateInfirmaryVisitDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<SavedInfirmaryVisitResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const { studentId } = dto;
    await currentPupilOrThrow(this.prisma, tenantId, studentId);
    const outcome = dto.outcome ?? InfirmaryOutcome.RETURNED_TO_CLASS;
    const content = {
      visitedAt: new Date(dto.visitedAt),
      reason: dto.reason,
      treatment: dto.treatment ?? null,
      temperature: dto.temperature ?? null,
      outcome,
    };
    const row = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.infirmaryVisit.create({
        data: { id: createId(), tenantId, studentId, ...content, recordedById: user.id },
        include: WITH_PUPIL,
      });
      const event = healthEvent('infirmary_visit', 'created', saved, {
        fields: changedFields({}, content),
      });
      await this.audit.record(event, user, meta, tx);
      return saved;
    });
    return this.savedAndTold(row, isToBeTold(outcome) ? outcome : null);
  }

  async update(
    id: string,
    dto: UpdateInfirmaryVisitDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<SavedInfirmaryVisitResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.infirmaryVisit.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!existing) throw new NotFoundException({ code: 'INFIRMARY_VISIT_NOT_FOUND' });
    const changes = {
      ...(dto.visitedAt !== undefined ? { visitedAt: new Date(dto.visitedAt) } : {}),
      ...(dto.reason !== undefined ? { reason: dto.reason } : {}),
      ...(dto.treatment !== undefined ? { treatment: dto.treatment } : {}),
      ...(dto.temperature !== undefined ? { temperature: dto.temperature } : {}),
      ...(dto.outcome !== undefined ? { outcome: dto.outcome } : {}),
    };
    const fields = changedFields(existing, changes);
    if (fields.length === 0) return this.toResponse(existing);
    const event = healthEvent('infirmary_visit', 'updated', existing, {
      previousAuthorId: existing.recordedById,
      fields,
    });
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(event, user, meta, tx);
      return tx.infirmaryVisit.update({ where: { id }, data: changes, include: WITH_PUPIL });
    });
    // Only another outcome is news. An emergency is, even for parents who already know the child
    // is sent home.
    const { outcome = existing.outcome } = dto;
    const isNews = outcome !== existing.outcome;
    return this.savedAndTold(row, isNews && isToBeTold(outcome) ? outcome : null);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.infirmaryVisit.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'INFIRMARY_VISIT_NOT_FOUND' });
    const event = healthEvent('infirmary_visit', 'deleted', existing, {
      previousAuthorId: existing.recordedById,
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.infirmaryVisit.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(event, user, meta, tx);
    });
  }

  private async savedAndTold(
    row: Row,
    outcome: OutcomeToTell | null,
  ): Promise<SavedInfirmaryVisitResponseDto> {
    const saved = this.toResponse(row);
    return outcome ? { ...saved, reachedParents: await this.tellParents(row, outcome) } : saved;
  }

  /**
   * Tells the parents, without waiting for it, and counts those a message gets to. The visit is
   * recorded already: what fails here says that nobody was told, not that nothing was saved.
   */
  private async tellParents(visit: Row, outcome: OutcomeToTell): Promise<number> {
    const { tenantId, studentId } = visit;
    try {
      const links = await this.prisma.parentStudent.findMany({
        where: { tenantId, studentId },
        select: { parentUserId: true },
      });
      const parents = links.map(({ parentUserId }) => parentUserId);
      const pupil = fullName(visit.student).trim();
      this.tenantContext.runDetached(() =>
        Promise.allSettled(
          parents.map((id) => this.fanout.fanoutInfirmaryVisit(tenantId, id, pupil, outcome)),
        ),
      );
      return await this.fanout.countReachable(tenantId, parents);
    } catch (err) {
      this.logger.error(`Parents not told of visit ${visit.id}: ${errorKind(err)}`);
      return 0;
    }
  }

  private toResponse(r: Row): InfirmaryVisitResponseDto {
    return {
      id: r.id,
      studentId: r.studentId,
      studentName: fullName(r.student),
      visitedAt: r.visitedAt.toISOString(),
      reason: r.reason,
      treatment: r.treatment,
      temperature: r.temperature,
      outcome: r.outcome,
      recordedById: r.recordedById,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
