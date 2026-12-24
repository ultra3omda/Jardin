import { ConflictException, Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { FeeAssignmentStatus, type FeeType } from '@prisma/client';

import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  CANCEL_ASSIGNMENTS,
  type CreateFeeTypeDto,
  type DeleteFeeTypeQueryDto,
  type FeeTypeDto,
  type UpdateFeeTypeDto,
} from './dto/fees.dto';
import { feeTypeOrThrow, holdFeeType } from './fee-type-lookup';
import { cancelHeld, type HeldAssignment, holdAssignments, isInvoiced } from './held-assignments';
import { LONG_WRITE } from './long-write';

/** G2 — The catalogue of fees: what a school charges for, by school year. */
@Injectable()
export class FeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** The latest year first. */
  async list(user: AuthenticatedUser): Promise<FeeTypeDto[]> {
    const tenantId = schoolOf(user);
    const fees = await this.prisma.feeType.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: [{ schoolYear: 'desc' }, { category: 'asc' }, { name: 'asc' }],
    });
    const assigned = await this.prisma.feeAssignment.groupBy({
      by: ['feeTypeId'],
      where: { tenantId, status: { not: FeeAssignmentStatus.CANCELLED } },
      _count: true,
    });
    const counts = new Map(assigned.map(({ feeTypeId, _count }) => [feeTypeId, _count]));
    return fees.map((fee) => toFeeTypeDto(fee, counts.get(fee.id)));
  }

  async create(
    user: AuthenticatedUser,
    { level, ...dto }: CreateFeeTypeDto,
    meta: RequestMeta,
  ): Promise<FeeTypeDto> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(async (tx) => {
      const fee = await tx.feeType.create({
        data: { id: createId(), tenantId, ...dto, level: level || null },
      });
      await this.audit.record(
        {
          action: 'fee_type.created',
          resource: 'fee_type',
          metadata: { feeTypeId: fee.id, ...dto, level: fee.level },
        },
        user,
        meta,
        tx,
      );
      return toFeeTypeDto(fee);
    });
  }

  /** What the pupils already owe does not change with the price of the catalogue. */
  async update(
    user: AuthenticatedUser,
    id: string,
    dto: UpdateFeeTypeDto,
    meta: RequestMeta,
  ): Promise<FeeTypeDto> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(async (tx) => {
      const before = await feeTypeOrThrow(tx, tenantId, id);
      const changes = describeChanges(
        { ...before, defaultAmount: before.defaultAmount.toNumber() },
        dto,
        { show: ['name', 'defaultAmount', 'active'] },
      );
      if (changes.fields.length > 0) {
        await this.audit.record(
          {
            action: 'fee_type.updated',
            resource: 'fee_type',
            metadata: { feeTypeId: id, name: before.name, ...changes },
          },
          user,
          meta,
          tx,
        );
      }
      const fee = await tx.feeType.update({
        where: { id },
        data: { name: dto.name, defaultAmount: dto.defaultAmount, active: dto.active },
        include: {
          _count: {
            select: { assignments: { where: { status: { not: FeeAssignmentStatus.CANCELLED } } } },
          },
        },
      });
      return toFeeTypeDto(fee, fee._count.assignments);
    });
  }

  /**
   * Deletes a fee nobody owes. When it was given to pupils, only if the request says
   * to take it back from them, and never once a family was invoiced.
   */
  async delete(
    user: AuthenticatedUser,
    id: string,
    { assignments }: DeleteFeeTypeQueryDto,
    meta: RequestMeta,
  ): Promise<void> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      const { name, schoolYear } = await holdFeeType(tx, tenantId, id);
      // First: a pupil who comes back with this fee is counted, or finds it deleted.
      await tx.feeType.update({ where: { id }, data: { deletedAt: new Date() } });
      const held = await holdAssignments(tx, tenantId, {
        feeTypeId: id,
        status: { not: FeeAssignmentStatus.CANCELLED },
      });
      assertMayBeDeleted(held, assignments === CANCEL_ASSIGNMENTS);

      await cancelHeld(tx, tenantId, held);
      await this.audit.record(
        {
          action: 'fee_type.deleted',
          resource: 'fee_type',
          metadata: {
            feeTypeId: id,
            name,
            schoolYear,
            cancelledAssignmentIds: held.map((assignment) => assignment.id),
            studentIds: held.map(({ studentId }) => studentId),
          },
        },
        user,
        meta,
        tx,
      );
    }, LONG_WRITE);
  }
}

function assertMayBeDeleted(held: readonly HeldAssignment[], mayCancel: boolean): void {
  const assignedCount = held.length;
  const invoicedCount = held.filter(isInvoiced).length;
  if (invoicedCount > 0) {
    throw new ConflictException({
      code: 'FEE_TYPE_INVOICED',
      message:
        'Des familles ont déjà une facture pour ce frais. Désactivez-le pour ne plus l’affecter.',
      assignedCount,
      invoicedCount,
    });
  }
  if (assignedCount > 0 && !mayCancel) {
    throw new ConflictException({
      code: 'FEE_TYPE_ASSIGNED',
      message: 'Des élèves ont ce frais. Annulez leurs affectations, ou désactivez le frais.',
      assignedCount,
    });
  }
}

function toFeeTypeDto(fee: FeeType, assignedCount = 0): FeeTypeDto {
  const { id, name, category, recurrence, level, schoolYear, active } = fee;
  const defaultAmount = fee.defaultAmount.toNumber();
  return {
    id,
    name,
    category,
    defaultAmount,
    recurrence,
    level,
    schoolYear,
    active,
    assignedCount,
  };
}
