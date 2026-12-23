import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, type AuditEvent } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { realChanges } from '../student-health/shared/entry-trace';
import { inOrder, pageOf, pageOfIds } from '../student-health/shared/list-page';
import { matchesName } from '../students/student-name-search';
import type {
  CreateVisitorLogDto,
  ListVisitorLogsQueryDto,
  ListVisitorLogsResponseDto,
  UpdateVisitorLogDto,
  VisitorLogResponseDto,
} from './dto/visitor-log.dto';

type Row = Prisma.VisitorLogGetPayload<Record<string, never>>;

const NEWEST_FIRST = [
  { checkInAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.VisitorLogOrderByWithRelationInput[];

@Injectable()
export class VisitorLogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListVisitorLogsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListVisitorLogsResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const where = { tenantId: user.tenantId, deletedAt: null };
    const search = query.search?.trim();
    if (search) return this.search(where, search, query);
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.visitorLog.findMany({ where, orderBy: NEWEST_FIRST, skip, take: pageSize }),
      this.prisma.visitorLog.count({ where }),
    ]);
    return { items: rows.map((r) => this.toResponse(r)), total, page, pageSize };
  }

  /** Matched here rather than in SQL: ILIKE does not see through accents. */
  private async search(
    where: { tenantId: string; deletedAt: null },
    search: string,
    query: ListVisitorLogsQueryDto,
  ): Promise<ListVisitorLogsResponseDto> {
    const visits = await this.prisma.visitorLog.findMany({
      where,
      select: { id: true, visitorName: true, reason: true, badgeNumber: true },
      orderBy: NEWEST_FIRST,
    });
    const found = visits.filter(({ visitorName, reason, badgeNumber }) =>
      matchesName([visitorName, reason, badgeNumber].join(' '), search),
    );
    const { ids, ...page } = pageOfIds(found, query);
    const rows = await this.prisma.visitorLog.findMany({ where: { ...where, id: { in: ids } } });
    return { items: inOrder(ids, rows).map((r) => this.toResponse(r)), ...page };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<VisitorLogResponseDto> {
    return this.toResponse(await this.findOrThrow(id, user));
  }

  async create(dto: CreateVisitorLogDto, user: AuthenticatedUser): Promise<VisitorLogResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.visitorLog.create({
      data: {
        id: createId(),
        tenantId: user.tenantId,
        visitorName: dto.visitorName.trim(),
        reason: dto.reason ?? null,
        checkInAt: new Date(dto.checkInAt),
        checkOutAt: dto.checkOutAt ? new Date(dto.checkOutAt) : null,
        badgeNumber: dto.badgeNumber ?? null,
        recordedById: user.id,
      },
    });
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateVisitorLogDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<VisitorLogResponseDto> {
    const existing = await this.findOrThrow(id, user);
    const changes = {
      ...(dto.visitorName !== undefined ? { visitorName: dto.visitorName.trim() } : {}),
      ...(dto.reason !== undefined ? { reason: dto.reason } : {}),
      ...(dto.checkInAt !== undefined ? { checkInAt: new Date(dto.checkInAt) } : {}),
      ...(dto.checkOutAt !== undefined
        ? { checkOutAt: dto.checkOutAt ? new Date(dto.checkOutAt) : null }
        : {}),
      ...(dto.badgeNumber !== undefined ? { badgeNumber: dto.badgeNumber } : {}),
    };
    const traced = realChanges(existing, changes, ['checkInAt', 'checkOutAt']);
    if (traced.fields.length === 0) return this.toResponse(existing);
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(this.eventOf('updated', existing, traced), user, meta, tx);
      return tx.visitorLog.update({ where: { id }, data: changes });
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const existing = await this.findOrThrow(id, user);
    await this.prisma.$transaction(async (tx) => {
      await tx.visitorLog.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(this.eventOf('deleted', existing), user, meta, tx);
    });
  }

  /** The visit keeps the name of its first author: the audit log tells who touched it since. */
  private eventOf(what: 'updated' | 'deleted', visit: Row, details: object = {}): AuditEvent {
    return {
      action: `visitor_log.${what}`,
      resource: 'visitor_log',
      metadata: { recordId: visit.id, previousAuthorId: visit.recordedById, ...details },
    };
  }

  private async findOrThrow(id: string, user: AuthenticatedUser): Promise<Row> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.visitorLog.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!row) throw new NotFoundException({ code: 'VISITOR_LOG_NOT_FOUND' });
    return row;
  }

  private toResponse(r: Row): VisitorLogResponseDto {
    return {
      id: r.id,
      visitorName: r.visitorName,
      reason: r.reason,
      checkInAt: r.checkInAt.toISOString(),
      checkOutAt: r.checkOutAt ? r.checkOutAt.toISOString() : null,
      badgeNumber: r.badgeNumber,
      recordedById: r.recordedById,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
