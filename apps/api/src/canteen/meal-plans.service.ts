import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MealRegime, Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { createOrRevive, TWIN_SELECT } from '../student-health/shared/create-or-revive';
import { currentPupilOrThrow } from '../student-health/shared/current-pupil';
import { changedFields, healthEvent } from '../student-health/shared/entry-trace';
import { inOrder } from '../student-health/shared/list-page';
import {
  assertMayRead,
  fullName,
  pageByName,
  PUPIL_NAME,
  pupilFilter,
} from '../student-health/shared/pupil-entries';
import type {
  CreateMealPlanDto,
  ListMealPlansQueryDto,
  ListMealPlansResponseDto,
  MealPlanResponseDto,
  UpdateMealPlanDto,
} from './dto/meal-plan.dto';

const WITH_PUPIL = { student: { select: PUPIL_NAME } } as const;

type Row = Prisma.MealPlanGetPayload<{ include: typeof WITH_PUPIL }>;

@Injectable()
export class MealPlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListMealPlansQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListMealPlansResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const keys = await this.prisma.mealPlan.findMany({
      where: { tenantId, deletedAt: null, ...(await pupilFilter(this.prisma, user, query)) },
      select: { id: true, ...WITH_PUPIL },
    });
    const { ids, ...page } = pageByName(keys, query);
    const rows = await this.prisma.mealPlan.findMany({
      where: { tenantId, id: { in: ids } },
      include: WITH_PUPIL,
    });
    return { items: inOrder(ids, rows).map((r) => this.toResponse(r)), ...page };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<MealPlanResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.mealPlan.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!row) throw new NotFoundException({ code: 'MEAL_PLAN_NOT_FOUND' });
    await assertMayRead(this.prisma, user, row.studentId);
    return this.toResponse(row);
  }

  async create(
    dto: CreateMealPlanDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<MealPlanResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const { studentId } = dto;
    await currentPupilOrThrow(this.prisma, tenantId, studentId);
    const content = {
      regime: dto.regime ?? MealRegime.STANDARD,
      allergies: dto.allergies ?? null,
      active: dto.active ?? true,
      notes: dto.notes ?? null,
    };
    const row = await this.prisma.$transaction(async (tx) => {
      const saved = await createOrRevive({
        duplicate: {
          code: 'MEAL_PLAN_ALREADY_EXISTS',
          message:
            "Cet élève a déjà un régime alimentaire. Modifiez-le au lieu d'en créer un autre.",
        },
        twin: await tx.mealPlan.findFirst({ where: { tenantId, studentId }, select: TWIN_SELECT }),
        create: () =>
          tx.mealPlan.create({
            data: { id: createId(), tenantId, studentId, ...content },
            include: WITH_PUPIL,
          }),
        revive: (id) =>
          tx.mealPlan.updateMany({
            where: { id, tenantId, deletedAt: { not: null } },
            data: { ...content, createdAt: new Date(), deletedAt: null },
          }),
        read: (id) =>
          tx.mealPlan.findFirstOrThrow({ where: { id, tenantId }, include: WITH_PUPIL }),
      });
      const event = healthEvent('meal_plan', 'created', saved, {
        fields: changedFields({}, content),
      });
      await this.audit.record(event, user, meta, tx);
      return saved;
    });
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateMealPlanDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<MealPlanResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.mealPlan.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!existing) throw new NotFoundException({ code: 'MEAL_PLAN_NOT_FOUND' });
    const changes = {
      ...(dto.regime !== undefined ? { regime: dto.regime } : {}),
      ...(dto.allergies !== undefined ? { allergies: dto.allergies } : {}),
      ...(dto.active !== undefined ? { active: dto.active } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
    };
    const fields = changedFields(existing, changes);
    if (fields.length === 0) return this.toResponse(existing);
    const row = await this.prisma.$transaction(async (tx) => {
      await this.audit.record(
        healthEvent('meal_plan', 'updated', existing, { fields }),
        user,
        meta,
        tx,
      );
      return tx.mealPlan.update({ where: { id }, data: changes, include: WITH_PUPIL });
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.mealPlan.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'MEAL_PLAN_NOT_FOUND' });
    await this.prisma.$transaction(async (tx) => {
      await tx.mealPlan.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(healthEvent('meal_plan', 'deleted', existing, {}), user, meta, tx);
    });
  }

  private toResponse(r: Row): MealPlanResponseDto {
    return {
      id: r.id,
      studentId: r.studentId,
      studentName: fullName(r.student),
      regime: r.regime,
      allergies: r.allergies,
      active: r.active,
      notes: r.notes,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
