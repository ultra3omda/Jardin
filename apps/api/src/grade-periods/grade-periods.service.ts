import { schoolYearOf } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { type GradePeriod, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { schoolOf } from '../evaluations/gradebook-access';
import { refuse } from '../evaluations/gradebook-refusals';
import type {
  CreateGradePeriodDto,
  GradePeriodResponseDto,
  ListGradePeriodsResponseDto,
  UpdateGradePeriodDto,
} from './dto/grade-period.dto';

const ISO_DAY_LENGTH = 'YYYY-MM-DD'.length;

/** Terms are made of whole days, whatever time a client sends with them. */
const toDay = (iso: string): Date => new Date(iso.slice(0, ISO_DAY_LENGTH));

/** Also refuses dates that are not dates, which compare to nothing. */
function ensureInOrder(startDate: Date, endDate: Date): void {
  if (!(endDate > startDate)) throw refuse.periodDatesReversed();
}

/** Two terms of a school year cannot share a name. */
function explainDuplicate(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw refuse.periodNameTaken();
  }
  throw error;
}

@Injectable()
export class GradePeriodsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async create(
    dto: CreateGradePeriodDto,
    user: AuthenticatedUser,
  ): Promise<GradePeriodResponseDto> {
    const tenantId = schoolOf(user);
    const startDate = toDay(dto.startDate);
    const endDate = toDay(dto.endDate);
    ensureInOrder(startDate, endDate);
    const created = await this.prisma.gradePeriod
      .create({
        data: {
          id: createId(),
          tenantId,
          name: dto.name,
          schoolYear: dto.schoolYear ?? schoolYearOf(dto.startDate.slice(0, ISO_DAY_LENGTH)),
          startDate,
          endDate,
          isClosed: false,
        },
      })
      .catch(explainDuplicate);
    return this.toResponse(created);
  }

  async list(user: AuthenticatedUser, schoolYear?: string): Promise<ListGradePeriodsResponseDto> {
    const where: Prisma.GradePeriodWhereInput = {
      tenantId: schoolOf(user),
      ...(schoolYear ? { schoolYear } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.gradePeriod.findMany({
        where,
        orderBy: [{ schoolYear: 'desc' }, { startDate: 'asc' }],
      }),
      this.prisma.gradePeriod.count({ where }),
    ]);
    return { items: items.map((p) => this.toResponse(p)), total };
  }

  /**
   * Renames, moves, closes or reopens a term. Closing makes its grades final, so
   * reopening is recorded with the number of report cards already handed out.
   */
  async update(
    id: string,
    dto: UpdateGradePeriodDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<GradePeriodResponseDto> {
    const existing = await this.find(id, user);
    const wanted = {
      name: dto.name,
      startDate: dto.startDate === undefined ? undefined : toDay(dto.startDate),
      endDate: dto.endDate === undefined ? undefined : toDay(dto.endDate),
    };
    ensureInOrder(wanted.startDate ?? existing.startDate, wanted.endDate ?? existing.endDate);
    const changes = describeChanges(existing, wanted, { show: ['name', 'startDate', 'endDate'] });
    const isClosed = dto.isClosed ?? existing.isClosed;
    const isDescribedAnew = changes.fields.length > 0;
    if (!isDescribedAnew && isClosed === existing.isClosed) return this.toResponse(existing);

    const updated = await this.prisma
      .$transaction(async (tx) => {
        const saved = await tx.gradePeriod.update({ where: { id }, data: { ...wanted, isClosed } });
        const trace = (action: string, details: Prisma.InputJsonObject) =>
          this.record(tx, action, saved, details, user, meta);
        if (isDescribedAnew) await trace('period.updated', changes);
        if (isClosed !== existing.isClosed) {
          const bulletinsAlreadyIssued = await tx.bulletin.count({
            where: { tenantId: saved.tenantId, gradePeriodId: id },
          });
          await trace(isClosed ? 'period.closed' : 'period.reopened', { bulletinsAlreadyIssued });
        }
        return saved;
      })
      .catch(explainDuplicate);
    return this.toResponse(updated);
  }

  close(
    id: string,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<GradePeriodResponseDto> {
    return this.update(id, { isClosed: true }, user, meta);
  }

  /**
   * Delete a grade period. Blocked when it still has evaluations or bulletins
   * (FK is onDelete: Restrict) — the caller must reassign/remove those first.
   */
  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const existing = await this.find(id, user);
    const inTheTerm = { tenantId: existing.tenantId, gradePeriodId: id };
    const [evaluations, bulletins] = await Promise.all([
      this.prisma.evaluation.count({ where: inTheTerm }),
      this.prisma.bulletin.count({ where: inTheTerm }),
    ]);
    if (evaluations + bulletins > 0) throw refuse.periodInUse();

    await this.prisma.$transaction(async (tx) => {
      await tx.gradePeriod.delete({ where: { id } });
      const { startDate, endDate, isClosed } = existing;
      const details = {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        isClosed,
      };
      await this.record(tx, 'period.deleted', existing, details, user, meta);
    });
  }

  private async find(id: string, user: AuthenticatedUser): Promise<GradePeriod> {
    const found = await this.prisma.gradePeriod.findFirst({
      where: { id, tenantId: schoolOf(user) },
    });
    if (!found) throw refuse.periodNotFound();
    return found;
  }

  private record(
    tx: Prisma.TransactionClient,
    action: string,
    { id, name, schoolYear }: GradePeriod,
    details: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    const metadata = { gradePeriodId: id, name, schoolYear, ...details };
    return this.audit.record({ action, resource: 'period', metadata }, user, meta, tx);
  }

  private toResponse(p: {
    id: string;
    name: string;
    schoolYear: string;
    startDate: Date;
    endDate: Date;
    isClosed: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): GradePeriodResponseDto {
    return {
      id: p.id,
      name: p.name,
      schoolYear: p.schoolYear,
      startDate: p.startDate,
      endDate: p.endDate,
      isClosed: p.isClosed,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  }
}
