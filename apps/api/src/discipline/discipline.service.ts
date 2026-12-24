import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { IncidentStatus, UserRole, type DisciplineIncident, type Prisma } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { FamilyNoticesService } from '../attendance/classroom/family-notices.service';
import { childrenOf, findClassOfSchool, schoolOf } from '../attendance/classroom/school-checks';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { toIncidentDto, WITH_PUPIL } from './discipline.mapper';
import type {
  CreateDisciplineIncidentDto,
  DisciplineIncidentResponseDto,
  ListDisciplineQueryDto,
  ListDisciplineResponseDto,
  ResolveDisciplineIncidentDto,
  UpdateDisciplineIncidentDto,
} from './dto/discipline.dto';

/**
 * The same words of the same person about the same pupil and day, within this
 * time: a second click, or a phone that got no answer and tries again.
 */
const SAME_REPORT_MS = 10 * 60 * 1000;

/** What is written about a child: the trace of a change names it, and never copies it. */
const CONTENT = ['type', 'occurredAt', 'description', 'sanction', 'resolutionNote'] as const;

interface Change {
  action: 'discipline.updated' | 'discipline.resolved' | 'discipline.deleted';
  data: Partial<DisciplineIncident>;
}

/** A field left out stays as it is; an emptied one is taken away. */
function textOrNull(text: string | null | undefined): string | null | undefined {
  return text === undefined ? undefined : text?.trim() || null;
}

@Injectable()
export class DisciplineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    { page, pageSize, status, studentId }: ListDisciplineQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListDisciplineResponseDto> {
    const readable = await this.readableBy(user, studentId);
    const [rows, counts] = await Promise.all([
      this.prisma.disciplineIncident.findMany({
        where: { ...readable, ...(status ? { status } : {}) },
        include: WITH_PUPIL,
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.disciplineIncident.groupBy({ by: ['status'], where: readable, _count: true }),
    ]);
    const countOf = (wanted: IncidentStatus) =>
      counts.find((group) => group.status === wanted)?._count ?? 0;
    const openCount = countOf(IncidentStatus.OPEN);
    const resolvedCount = countOf(IncidentStatus.RESOLVED);
    const total = status ? countOf(status) : openCount + resolvedCount;
    return { items: rows.map(toIncidentDto), total, openCount, resolvedCount };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<DisciplineIncidentResponseDto> {
    const row = await this.find(this.prisma, user, id);
    if (user.role === UserRole.PARENT) {
      const children = await childrenOf(this.prisma, row.tenantId, user.id);
      if (!children.some((child) => child.id === row.studentId)) {
        throw new ForbiddenException({
          code: 'STUDENT_NOT_OWNED_BY_PARENT',
          message: "Cet incident ne concerne pas l'un de vos enfants.",
        });
      }
    }
    return toIncidentDto(row);
  }

  async create(
    dto: CreateDisciplineIncidentDto,
    user: AuthenticatedUser,
  ): Promise<DisciplineIncidentResponseDto> {
    const tenantId = schoolOf(user);
    const { studentId, type } = dto;
    const report = {
      tenantId,
      studentId,
      type,
      classId: dto.classId ?? null,
      occurredAt: toDateColumn(dto.occurredAt),
      description: dto.description.trim(),
      sanction: textOrNull(dto.sanction) ?? null,
      reportedById: user.id,
    };
    const { row, isNew } = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `discipline:${studentId}`);
      await this.assertPupil(tx, tenantId, studentId);
      if (report.classId) await findClassOfSchool(tx, tenantId, report.classId);
      const createdAt = { gte: new Date(Date.now() - SAME_REPORT_MS) };
      const same = await tx.disciplineIncident.findFirst({
        where: { ...report, createdAt, deletedAt: null },
        include: WITH_PUPIL,
      });
      if (same) return { row: same, isNew: false };
      const data = { id: createId(), ...report };
      const row = await tx.disciplineIncident.create({ data, include: WITH_PUPIL });
      return { row, isNew: true };
    });
    if (isNew) {
      this.families.schedule(tenantId, [studentId], ({ parentUserId, studentName }) =>
        this.fanout.fanoutDisciplineIncident(tenantId, parentUserId, studentName, type),
      );
    }
    return toIncidentDto(row);
  }

  async update(
    id: string,
    dto: UpdateDisciplineIncidentDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<DisciplineIncidentResponseDto> {
    return this.change(id, user, meta, () => ({
      action: 'discipline.updated',
      data: {
        type: dto.type ?? undefined,
        occurredAt: dto.occurredAt ? toDateColumn(dto.occurredAt) : undefined,
        description: dto.description?.trim(),
        sanction: textOrNull(dto.sanction),
      },
    }));
  }

  /** Who resolved an incident first stays the one who did: only the note can still change. */
  async resolve(
    id: string,
    dto: ResolveDisciplineIncidentDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<DisciplineIncidentResponseDto> {
    const resolutionNote = dto.resolutionNote?.trim();
    return this.change(id, user, meta, ({ status }) =>
      status === IncidentStatus.RESOLVED
        ? { action: 'discipline.updated', data: { resolutionNote } }
        : {
            action: 'discipline.resolved',
            data: {
              resolutionNote,
              status: IncidentStatus.RESOLVED,
              resolvedAt: new Date(),
              resolvedById: user.id,
            },
          },
    );
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta): Promise<void> {
    await this.change(id, user, meta, () => ({
      action: 'discipline.deleted',
      data: { deletedAt: new Date() },
    }));
  }

  /** Changes an incident and keeps who did it. Two changes of the same one wait for each other. */
  private async change(
    id: string,
    user: AuthenticatedUser,
    meta: RequestMeta,
    decide: (stored: DisciplineIncident) => Change,
  ): Promise<DisciplineIncidentResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `discipline-incident:${id}`);
      const stored = await this.find(tx, user, id);
      const { action, data } = decide(stored);
      const { fields } = describeChanges(stored, data, { show: [], hide: CONTENT });
      if (action === 'discipline.updated' && fields.length === 0) return toIncidentDto(stored);

      const { tenantId, studentId, reportedById } = stored;
      const changed = fields.length > 0 ? { fields } : {};
      const metadata = { incidentId: id, studentId, reportedById, ...changed };
      await this.audit.record(
        { action, resource: 'discipline_incident', metadata },
        user,
        meta,
        tx,
      );
      const where = { id, tenantId };
      return toIncidentDto(
        await tx.disciplineIncident.update({ where, data, include: WITH_PUPIL }),
      );
    });
  }

  private async find(
    db: Pick<Prisma.TransactionClient, 'disciplineIncident'>,
    user: AuthenticatedUser,
    id: string,
  ) {
    const row = await db.disciplineIncident.findFirst({
      where: { id, tenantId: schoolOf(user), deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!row) {
      throw new NotFoundException({
        code: 'INCIDENT_NOT_FOUND',
        message: 'Cet incident est introuvable.',
      });
    }
    return row;
  }

  private async readableBy(
    user: AuthenticatedUser,
    studentId: string | undefined,
  ): Promise<Prisma.DisciplineIncidentWhereInput> {
    const tenantId = schoolOf(user);
    const asked = { tenantId, deletedAt: null, ...(studentId ? { studentId } : {}) };
    if (user.role !== UserRole.PARENT) return asked;
    const children = await childrenOf(this.prisma, tenantId, user.id);
    return { ...asked, AND: { studentId: { in: children.map((child) => child.id) } } };
  }

  private async assertPupil(
    db: Pick<Prisma.TransactionClient, 'student'>,
    tenantId: string,
    id: string,
  ): Promise<void> {
    const known = await db.student.count({ where: { id, tenantId, deletedAt: null } });
    if (known === 0) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: "Cet élève est introuvable ou a quitté l'école.",
      });
    }
  }
}
