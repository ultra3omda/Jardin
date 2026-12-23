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
  CreateSecurityIncidentDto,
  ListSecurityIncidentsQueryDto,
  ListSecurityIncidentsResponseDto,
  ResolveSecurityIncidentDto,
  SecurityIncidentResponseDto,
  UpdateSecurityIncidentDto,
} from './dto/security-incident.dto';

type Row = Prisma.SecurityIncidentGetPayload<Record<string, never>>;

const NEWEST_FIRST = [
  { occurredAt: 'desc' },
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.SecurityIncidentOrderByWithRelationInput[];

@Injectable()
export class SecurityIncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListSecurityIncidentsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListSecurityIncidentsResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const where: Prisma.SecurityIncidentWhereInput = {
      tenantId: user.tenantId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
    };
    const search = query.search?.trim();
    if (search) return this.search(where, search, query);
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.securityIncident.findMany({ where, orderBy: NEWEST_FIRST, skip, take: pageSize }),
      this.prisma.securityIncident.count({ where }),
    ]);
    return { items: rows.map((r) => this.toResponse(r)), total, page, pageSize };
  }

  /** Matched here rather than in SQL: ILIKE does not see through accents. */
  private async search(
    where: Prisma.SecurityIncidentWhereInput,
    search: string,
    query: ListSecurityIncidentsQueryDto,
  ): Promise<ListSecurityIncidentsResponseDto> {
    const incidents = await this.prisma.securityIncident.findMany({
      where,
      select: { id: true, location: true, description: true, resolutionNote: true },
      orderBy: NEWEST_FIRST,
    });
    const found = incidents.filter(({ location, description, resolutionNote }) =>
      matchesName([location, description, resolutionNote].join(' '), search),
    );
    const { ids, ...page } = pageOfIds(found, query);
    const rows = await this.prisma.securityIncident.findMany({
      where: { ...where, id: { in: ids } },
    });
    return { items: inOrder(ids, rows).map((r) => this.toResponse(r)), ...page };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<SecurityIncidentResponseDto> {
    return this.toResponse(await this.findOrThrow(id, user));
  }

  async create(
    dto: CreateSecurityIncidentDto,
    user: AuthenticatedUser,
  ): Promise<SecurityIncidentResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.securityIncident.create({
      data: {
        id: createId(),
        tenantId: user.tenantId,
        type: dto.type,
        severity: dto.severity ?? 'LOW',
        location: dto.location ?? null,
        occurredAt: new Date(dto.occurredAt),
        description: dto.description,
        reportedById: user.id,
      },
    });
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateSecurityIncidentDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<SecurityIncidentResponseDto> {
    const existing = await this.findOrThrow(id, user);
    const changes = {
      ...(dto.type !== undefined ? { type: dto.type } : {}),
      ...(dto.severity !== undefined ? { severity: dto.severity } : {}),
      ...(dto.location !== undefined ? { location: dto.location } : {}),
      ...(dto.occurredAt !== undefined ? { occurredAt: new Date(dto.occurredAt) } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
    };
    const traced = realChanges(existing, changes, ['type', 'severity', 'occurredAt']);
    if (traced.fields.length === 0) return this.toResponse(existing);
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(this.eventOf('updated', existing, traced), user, meta, tx);
      return tx.securityIncident.update({ where: { id }, data: changes });
    });
    return this.toResponse(row);
  }

  async resolve(
    id: string,
    dto: ResolveSecurityIncidentDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<SecurityIncidentResponseDto> {
    const existing = await this.findOrThrow(id, user);
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(this.eventOf('resolved', existing), user, meta, tx);
      return tx.securityIncident.update({
        where: { id },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          resolvedById: user.id,
          ...(dto.resolutionNote !== undefined ? { resolutionNote: dto.resolutionNote } : {}),
        },
      });
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const existing = await this.findOrThrow(id, user);
    await this.prisma.$transaction(async (tx) => {
      await tx.securityIncident.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(this.eventOf('deleted', existing), user, meta, tx);
    });
  }

  /** The incident keeps the name of its first author: the audit log tells who touched it since. */
  private eventOf(
    what: 'updated' | 'resolved' | 'deleted',
    incident: Row,
    details: object = {},
  ): AuditEvent {
    return {
      action: `security_incident.${what}`,
      resource: 'security_incident',
      metadata: { recordId: incident.id, previousAuthorId: incident.reportedById, ...details },
    };
  }

  private async findOrThrow(id: string, user: AuthenticatedUser): Promise<Row> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.securityIncident.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!row) throw new NotFoundException({ code: 'SECURITY_INCIDENT_NOT_FOUND' });
    return row;
  }

  private toResponse(r: Row): SecurityIncidentResponseDto {
    return {
      id: r.id,
      type: r.type,
      severity: r.severity,
      location: r.location,
      occurredAt: r.occurredAt.toISOString(),
      description: r.description,
      status: r.status,
      resolutionNote: r.resolutionNote,
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      reportedById: r.reportedById,
      resolvedById: r.resolvedById,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
