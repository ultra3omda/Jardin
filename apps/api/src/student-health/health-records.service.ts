import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type {
  CreateHealthRecordDto,
  HealthRecordResponseDto,
  ListHealthRecordsQueryDto,
  ListHealthRecordsResponseDto,
  UpdateHealthRecordDto,
} from './dto/health-record.dto';
import { createOrRevive, TWIN_SELECT } from './shared/create-or-revive';
import { currentPupilOrThrow } from './shared/current-pupil';
import { changedFields, healthEvent } from './shared/entry-trace';
import { inOrder } from './shared/list-page';
import {
  assertMayRead,
  fullName,
  pageByName,
  PUPIL_NAME,
  pupilFilter,
} from './shared/pupil-entries';

const WITH_PUPIL = { student: { select: PUPIL_NAME } } as const;

type Row = Prisma.HealthRecordGetPayload<{ include: typeof WITH_PUPIL }>;

const contentOf = (dto: CreateHealthRecordDto) => ({
  bloodType: dto.bloodType ?? null,
  allergies: dto.allergies ?? null,
  chronicConditions: dto.chronicConditions ?? null,
  medications: dto.medications ?? null,
  dietaryRestrictions: dto.dietaryRestrictions ?? null,
  doctorName: dto.doctorName ?? null,
  doctorPhone: dto.doctorPhone ?? null,
  emergencyContactName: dto.emergencyContactName ?? null,
  emergencyContactPhone: dto.emergencyContactPhone ?? null,
  notes: dto.notes ?? null,
});

@Injectable()
export class HealthRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListHealthRecordsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListHealthRecordsResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const keys = await this.prisma.healthRecord.findMany({
      where: { tenantId, deletedAt: null, ...(await pupilFilter(this.prisma, user, query)) },
      select: { id: true, ...WITH_PUPIL },
    });
    const { ids, ...page } = pageByName(keys, query);
    const rows = await this.prisma.healthRecord.findMany({
      where: { tenantId, id: { in: ids } },
      include: WITH_PUPIL,
    });
    return { items: inOrder(ids, rows).map((r) => this.toResponse(r)), ...page };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<HealthRecordResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.healthRecord.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!row) throw new NotFoundException({ code: 'HEALTH_RECORD_NOT_FOUND' });
    await assertMayRead(this.prisma, user, row.studentId);
    return this.toResponse(row);
  }

  async create(
    dto: CreateHealthRecordDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<HealthRecordResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const { studentId } = dto;
    await currentPupilOrThrow(this.prisma, tenantId, studentId);
    const content = contentOf(dto);
    const signed = { ...content, updatedById: user.id };
    const row = await this.prisma.$transaction(async (tx) => {
      const saved = await createOrRevive({
        duplicate: {
          code: 'HEALTH_RECORD_ALREADY_EXISTS',
          message:
            "Cet élève a déjà un dossier de santé. Complétez-le au lieu d'en créer un autre.",
        },
        twin: await tx.healthRecord.findFirst({
          where: { tenantId, studentId },
          select: TWIN_SELECT,
        }),
        create: () =>
          tx.healthRecord.create({
            data: { id: createId(), tenantId, studentId, ...signed },
            include: WITH_PUPIL,
          }),
        revive: (id) =>
          tx.healthRecord.updateMany({
            where: { id, tenantId, deletedAt: { not: null } },
            data: { ...signed, createdAt: new Date(), deletedAt: null },
          }),
        read: (id) =>
          tx.healthRecord.findFirstOrThrow({ where: { id, tenantId }, include: WITH_PUPIL }),
      });
      const event = healthEvent('health_record', 'created', saved, {
        fields: changedFields({}, content),
      });
      await this.audit.record(event, user, meta, tx);
      return saved;
    });
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateHealthRecordDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<HealthRecordResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.healthRecord.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!existing) throw new NotFoundException({ code: 'HEALTH_RECORD_NOT_FOUND' });
    const changes = {
      ...(dto.bloodType !== undefined ? { bloodType: dto.bloodType } : {}),
      ...(dto.allergies !== undefined ? { allergies: dto.allergies } : {}),
      ...(dto.chronicConditions !== undefined ? { chronicConditions: dto.chronicConditions } : {}),
      ...(dto.medications !== undefined ? { medications: dto.medications } : {}),
      ...(dto.dietaryRestrictions !== undefined
        ? { dietaryRestrictions: dto.dietaryRestrictions }
        : {}),
      ...(dto.doctorName !== undefined ? { doctorName: dto.doctorName } : {}),
      ...(dto.doctorPhone !== undefined ? { doctorPhone: dto.doctorPhone } : {}),
      ...(dto.emergencyContactName !== undefined
        ? { emergencyContactName: dto.emergencyContactName }
        : {}),
      ...(dto.emergencyContactPhone !== undefined
        ? { emergencyContactPhone: dto.emergencyContactPhone }
        : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
    };
    const fields = changedFields(existing, changes);
    // Somebody who saves without changing a word does not sign for the words of others.
    if (fields.length === 0) return this.toResponse(existing);
    const event = healthEvent('health_record', 'updated', existing, {
      previousAuthorId: existing.updatedById,
      fields,
    });
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(event, user, meta, tx);
      return tx.healthRecord.update({
        where: { id },
        data: { ...changes, updatedById: user.id },
        include: WITH_PUPIL,
      });
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.healthRecord.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'HEALTH_RECORD_NOT_FOUND' });
    const event = healthEvent('health_record', 'deleted', existing, {
      previousAuthorId: existing.updatedById,
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.healthRecord.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(event, user, meta, tx);
    });
  }

  private toResponse(r: Row): HealthRecordResponseDto {
    return {
      id: r.id,
      studentId: r.studentId,
      studentName: fullName(r.student),
      bloodType: r.bloodType,
      allergies: r.allergies,
      chronicConditions: r.chronicConditions,
      medications: r.medications,
      dietaryRestrictions: r.dietaryRestrictions,
      doctorName: r.doctorName,
      doctorPhone: r.doctorPhone,
      emergencyContactName: r.emergencyContactName,
      emergencyContactPhone: r.emergencyContactPhone,
      notes: r.notes,
      updatedById: r.updatedById,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
