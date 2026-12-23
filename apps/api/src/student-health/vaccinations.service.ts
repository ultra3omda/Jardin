import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import type {
  CreateVaccinationDto,
  ListVaccinationsQueryDto,
  ListVaccinationsResponseDto,
  UpdateVaccinationDto,
  VaccinationResponseDto,
} from './dto/vaccination.dto';

import { currentPupilOrThrow } from './shared/current-pupil';
import { pageOf } from './shared/list-page';
import { assertMayRead, fullName, PUPIL_NAME, pupilFilter } from './shared/pupil-entries';

const WITH_PUPIL = { student: { select: PUPIL_NAME } } as const;

type Row = Prisma.VaccinationGetPayload<{ include: typeof WITH_PUPIL }>;

@Injectable()
export class VaccinationsService {
  constructor(private readonly prisma: PrismaService) {}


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

  async create(dto: CreateVaccinationDto, user: AuthenticatedUser): Promise<VaccinationResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    await currentPupilOrThrow(this.prisma, user.tenantId, dto.studentId);
    const row = await this.prisma.vaccination.create({
      data: {
        id: createId(),
        tenantId: user.tenantId,
        studentId: dto.studentId,
        vaccineName: dto.vaccineName.trim(),
        administeredAt: new Date(dto.administeredAt),
        nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : null,
        notes: dto.notes ?? null,
        recordedById: user.id,
      },
      include: WITH_PUPIL,
    });
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateVaccinationDto,
    user: AuthenticatedUser,
  ): Promise<VaccinationResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.vaccination.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'VACCINATION_NOT_FOUND' });
    const row = await this.prisma.vaccination.update({
      where: { id },
      data: {
        ...(dto.vaccineName !== undefined ? { vaccineName: dto.vaccineName.trim() } : {}),
        ...(dto.administeredAt !== undefined
          ? { administeredAt: new Date(dto.administeredAt) }
          : {}),
        ...(dto.nextDueAt !== undefined
          ? { nextDueAt: dto.nextDueAt ? new Date(dto.nextDueAt) : null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: WITH_PUPIL,
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.vaccination.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'VACCINATION_NOT_FOUND' });
    await this.prisma.vaccination.update({ where: { id }, data: { deletedAt: new Date() } });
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
