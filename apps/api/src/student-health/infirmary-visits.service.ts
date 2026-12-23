import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InfirmaryOutcome, Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type {
  CreateInfirmaryVisitDto,
  InfirmaryVisitResponseDto,
  ListInfirmaryVisitsQueryDto,
  ListInfirmaryVisitsResponseDto,
  UpdateInfirmaryVisitDto,
} from './dto/infirmary-visit.dto';

import { currentPupilOrThrow } from './shared/current-pupil';
import { pageOf } from './shared/list-page';
import { assertMayRead, fullName, PUPIL_NAME, pupilFilter } from './shared/pupil-entries';

const WITH_PUPIL = { student: { select: PUPIL_NAME } } as const;

type Row = Prisma.InfirmaryVisitGetPayload<{ include: typeof WITH_PUPIL }>;

/** Outcomes that trigger a parent notification. */
const NOTIFY_OUTCOMES: ReadonlySet<InfirmaryOutcome> = new Set([
  InfirmaryOutcome.SENT_HOME,
  InfirmaryOutcome.EMERGENCY,
]);

@Injectable()
export class InfirmaryVisitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly tenantContext: TenantContextService,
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
  ): Promise<InfirmaryVisitResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const pupil = await currentPupilOrThrow(this.prisma, user.tenantId, dto.studentId);
    const outcome = dto.outcome ?? InfirmaryOutcome.RETURNED_TO_CLASS;
    const row = await this.prisma.infirmaryVisit.create({
      data: {
        id: createId(),
        tenantId: user.tenantId,
        studentId: dto.studentId,
        visitedAt: new Date(dto.visitedAt),
        reason: dto.reason,
        treatment: dto.treatment ?? null,
        temperature: dto.temperature ?? null,
        outcome,
        recordedById: user.id,
      },
      include: WITH_PUPIL,
    });
    if (NOTIFY_OUTCOMES.has(outcome)) {
      const notifyTenantId = user.tenantId;
      this.tenantContext.runDetached(() =>
        this.fanoutVisit(
          notifyTenantId,
          dto.studentId,
          fullName(pupil).trim(),
          outcome as 'SENT_HOME' | 'EMERGENCY',
        ),
      );
    }
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateInfirmaryVisitDto,
    user: AuthenticatedUser,
  ): Promise<InfirmaryVisitResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.infirmaryVisit.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!existing) throw new NotFoundException({ code: 'INFIRMARY_VISIT_NOT_FOUND' });
    const row = await this.prisma.infirmaryVisit.update({
      where: { id },
      data: {
        ...(dto.visitedAt !== undefined ? { visitedAt: new Date(dto.visitedAt) } : {}),
        ...(dto.reason !== undefined ? { reason: dto.reason } : {}),
        ...(dto.treatment !== undefined ? { treatment: dto.treatment } : {}),
        ...(dto.temperature !== undefined ? { temperature: dto.temperature } : {}),
        ...(dto.outcome !== undefined ? { outcome: dto.outcome } : {}),
      },
      include: WITH_PUPIL,
    });
    // The form always sends the outcome: only a different one is news. An
    // emergency is, even for parents who already know the child is sent home.
    if (
      dto.outcome !== undefined &&
      dto.outcome !== existing.outcome &&
      NOTIFY_OUTCOMES.has(dto.outcome)
    ) {
      const notifyTenantId = user.tenantId;
      this.tenantContext.runDetached(() =>
        this.fanoutVisit(
          notifyTenantId,
          existing.studentId,
          fullName(existing.student).trim(),
          dto.outcome as 'SENT_HOME' | 'EMERGENCY',
        ),
      );
    }
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.infirmaryVisit.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'INFIRMARY_VISIT_NOT_FOUND' });
    await this.prisma.infirmaryVisit.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  private async fanoutVisit(
    tenantId: string,
    studentId: string,
    studentName: string,
    outcome: 'SENT_HOME' | 'EMERGENCY',
  ): Promise<void> {
    const parents = await this.prisma.parentStudent.findMany({
      where: { tenantId, studentId },
      select: { parentUserId: true },
    });
    await Promise.allSettled(
      parents.map((p) =>
        this.fanout.fanoutInfirmaryVisit(tenantId, p.parentUserId, studentName, outcome),
      ),
    );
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
