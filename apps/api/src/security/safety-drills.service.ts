import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, type AuditEvent } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { realChanges } from '../student-health/shared/entry-trace';
import { pageOf } from '../student-health/shared/list-page';
import type {
  CreateSafetyDrillDto,
  ListSafetyDrillsQueryDto,
  ListSafetyDrillsResponseDto,
  SafetyDrillResponseDto,
  UpdateSafetyDrillDto,
} from './dto/safety-drill.dto';

type Row = Prisma.SafetyDrillGetPayload<Record<string, never>>;

@Injectable()
export class SafetyDrillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListSafetyDrillsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListSafetyDrillsResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const where: Prisma.SafetyDrillWhereInput = { tenantId: user.tenantId, deletedAt: null };
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.safetyDrill.findMany({
        where,
        orderBy: [{ conductedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.safetyDrill.count({ where }),
    ]);
    return { items: rows.map((r) => this.toResponse(r)), total, page, pageSize };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<SafetyDrillResponseDto> {
    return this.toResponse(await this.findOrThrow(id, user));
  }

  async create(dto: CreateSafetyDrillDto, user: AuthenticatedUser): Promise<SafetyDrillResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.safetyDrill.create({
      data: {
        id: createId(),
        tenantId: user.tenantId,
        type: dto.type,
        conductedAt: new Date(dto.conductedAt),
        durationMin: dto.durationMin ?? null,
        notes: dto.notes ?? null,
        recordedById: user.id,
      },
    });
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateSafetyDrillDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<SafetyDrillResponseDto> {
    const existing = await this.findOrThrow(id, user);
    const changes = {
      ...(dto.type !== undefined ? { type: dto.type } : {}),
      ...(dto.conductedAt !== undefined ? { conductedAt: new Date(dto.conductedAt) } : {}),
      ...(dto.durationMin !== undefined ? { durationMin: dto.durationMin } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
    };
    const traced = realChanges(existing, changes, ['type', 'conductedAt', 'durationMin']);
    if (traced.fields.length === 0) return this.toResponse(existing);
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(this.eventOf('updated', existing, traced), user, meta, tx);
      return tx.safetyDrill.update({ where: { id }, data: changes });
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const existing = await this.findOrThrow(id, user);
    await this.prisma.$transaction(async (tx) => {
      await tx.safetyDrill.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(this.eventOf('deleted', existing), user, meta, tx);
    });
  }

  /** The drill keeps the name of its first author: the audit log tells who touched it since. */
  private eventOf(what: 'updated' | 'deleted', drill: Row, details: object = {}): AuditEvent {
    return {
      action: `safety_drill.${what}`,
      resource: 'safety_drill',
      metadata: { recordId: drill.id, previousAuthorId: drill.recordedById, ...details },
    };
  }

  private async findOrThrow(id: string, user: AuthenticatedUser): Promise<Row> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.safetyDrill.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!row) throw new NotFoundException({ code: 'SAFETY_DRILL_NOT_FOUND' });
    return row;
  }

  private toResponse(r: Row): SafetyDrillResponseDto {
    return {
      id: r.id,
      type: r.type,
      conductedAt: r.conductedAt.toISOString(),
      durationMin: r.durationMin,
      notes: r.notes,
      recordedById: r.recordedById,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
