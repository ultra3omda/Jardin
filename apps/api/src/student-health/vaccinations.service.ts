import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type {
  CreateVaccinationDto,
  ListVaccinationsQueryDto,
  ListVaccinationsResponseDto,
  UpdateVaccinationDto,
  VaccinationResponseDto,
} from './dto/vaccination.dto';
import { currentPupilOrThrow } from './shared/current-pupil';
import { changedFields, healthEvent } from './shared/entry-trace';
import { pageOf } from './shared/list-page';
import { assertMayRead, fullName, PUPIL_NAME, pupilFilter } from './shared/pupil-entries';

const WITH_PUPIL = { student: { select: PUPIL_NAME } } as const;

type Row = Prisma.VaccinationGetPayload<{ include: typeof WITH_PUPIL }>;

@Injectable()
export class VaccinationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListVaccinationsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListVaccinationsResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const where: Prisma.VaccinationWhereInput = {
      tenantId: user.tenantId,
      deletedAt: null,
      ...(await pupilFilter(this.prisma, user, query)),
    };
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.vaccination.findMany({
        where,
        include: WITH_PUPIL,
        orderBy: [{ administeredAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.vaccination.count({ where }),
    ]);
    return { items: rows.map((r) => this.toResponse(r)), total, page, pageSize };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<VaccinationResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.vaccination.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!row) throw new NotFoundException({ code: 'VACCINATION_NOT_FOUND' });
    await assertMayRead(this.prisma, user, row.studentId);
    return this.toResponse(row);
  }

  async create(
    dto: CreateVaccinationDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<VaccinationResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const { studentId } = dto;
    await currentPupilOrThrow(this.prisma, tenantId, studentId);
    const content = {
      vaccineName: dto.vaccineName.trim(),
      administeredAt: new Date(dto.administeredAt),
      nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : null,
      notes: dto.notes ?? null,
    };
    const row = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.vaccination.create({
        data: { id: createId(), tenantId, studentId, ...content, recordedById: user.id },
        include: WITH_PUPIL,
      });
      const event = healthEvent('vaccination', 'created', saved, {
        fields: changedFields({}, content),
      });
      await this.audit.record(event, user, meta, tx);
      return saved;
    });
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateVaccinationDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<VaccinationResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.vaccination.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!existing) throw new NotFoundException({ code: 'VACCINATION_NOT_FOUND' });
    const changes = {
      ...(dto.vaccineName !== undefined ? { vaccineName: dto.vaccineName.trim() } : {}),
      ...(dto.administeredAt !== undefined ? { administeredAt: new Date(dto.administeredAt) } : {}),
      ...(dto.nextDueAt !== undefined
        ? { nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : null }
        : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
    };
    const fields = changedFields(existing, changes);
    if (fields.length === 0) return this.toResponse(existing);
    const event = healthEvent('vaccination', 'updated', existing, {
      previousAuthorId: existing.recordedById,
      fields,
    });
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(event, user, meta, tx);
      return tx.vaccination.update({ where: { id }, data: changes, include: WITH_PUPIL });
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.vaccination.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'VACCINATION_NOT_FOUND' });
    const event = healthEvent('vaccination', 'deleted', existing, {
      previousAuthorId: existing.recordedById,
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.vaccination.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(event, user, meta, tx);
    });
  }

  private toResponse(r: Row): VaccinationResponseDto {
    return {
      id: r.id,
      studentId: r.studentId,
      studentName: fullName(r.student),
      vaccineName: r.vaccineName,
      administeredAt: r.administeredAt.toISOString().slice(0, 10),
      nextDueAt: r.nextDueAt ? r.nextDueAt.toISOString().slice(0, 10) : null,
      notes: r.notes,
      recordedById: r.recordedById,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
