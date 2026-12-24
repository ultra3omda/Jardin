import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { FeeAssignmentStatus, Prisma } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import { schoolOf } from '../../attendance/classroom/school-checks';
import { todayAt } from '../../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { FeeAssignmentDto } from './dto/fee-assignments.dto';
import { ASSIGNMENT_DETAIL, toFeeAssignmentDto } from './fee-assignment-view';
import { firstDueDateAfter, labelOfExtra } from './fee-schedule';
import {
  cancelHeld,
  type HeldAssignment,
  type HeldInstalment,
  holdAssignments,
} from './held-assignments';
import { duesOf } from './instalment-dues';
import { refreshAssignmentStatus } from './installment-ledger';
import { respread } from './respread';

const NOTHING = new Prisma.Decimal(0);

const sumOf = (instalments: readonly HeldInstalment[]): Prisma.Decimal =>
  instalments.reduce((sum, { amount }) => sum.add(amount), NOTHING);

/** G2 — Corrects what a pupil owes for a fee, or takes the fee back from them. */
@Injectable()
export class AssignmentChangesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /**
   * Another amount, or a discount: shared between the instalments that are neither
   * invoiced nor paid. The others never change, since a family holds their invoice.
   */
  async change(
    user: AuthenticatedUser,
    id: string,
    totalAmount: number,
    meta: RequestMeta,
  ): Promise<FeeAssignmentDto> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(async (tx) => {
      const held = await holdOne(tx, tenantId, id);
      const { studentId, feeTypeId, feeType, installments } = held;
      const total = new Prisma.Decimal(totalAmount);
      if (!total.eq(held.totalAmount) || !total.eq(sumOf(installments))) {
        await moveInstalments(tx, held, total);
        await tx.feeAssignment.updateMany({
          where: { id, tenantId },
          data: { totalAmount: total, advanceAmount: 0 },
        });
        await refreshAssignmentStatus(tx, tenantId, id);
        const changes = describeChanges(
          {
            totalAmount: held.totalAmount.toNumber(),
            advanceAmount: held.advanceAmount.toNumber(),
          },
          { totalAmount, advanceAmount: 0 },
          { show: ['totalAmount', 'advanceAmount'] },
        );
        const metadata = {
          assignmentId: id,
          studentId,
          feeTypeId,
          feeName: feeType.name,
          ...changes,
        };
        const event = { action: 'fee_assignment.updated', resource: 'fee_assignment', metadata };
        await this.audit.record(event, user, meta, tx);
      }
      return describe(tx, tenantId, id);
    });
  }

  /** Refused once something was paid or invoiced. A second request finds it cancelled. */
  async cancel(user: AuthenticatedUser, id: string, meta: RequestMeta): Promise<void> {
    const tenantId = schoolOf(user);
    await this.prisma.$transaction(async (tx) => {
      const held = await holdOne(tx, tenantId, id, { mayBeCancelled: true });
      if (held.status === FeeAssignmentStatus.CANCELLED) return;
      assertNothingInvoiced(held);
      await cancelHeld(tx, tenantId, [held]);
      const { studentId, feeTypeId, feeType, schoolYear, totalAmount } = held;
      const metadata = {
        assignmentId: id,
        studentId,
        feeTypeId,
        feeName: feeType.name,
        schoolYear,
        totalAmount: totalAmount.toNumber(),
      };
      const event = { action: 'fee_assignment.cancelled', resource: 'fee_assignment', metadata };
      await this.audit.record(event, user, meta, tx);
    });
  }
}

async function holdOne(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
  { mayBeCancelled = false } = {},
): Promise<HeldAssignment> {
  const [held] = await holdAssignments(tx, tenantId, { id });
  if (!held || (held.status === FeeAssignmentStatus.CANCELLED && !mayBeCancelled)) {
    throw new NotFoundException({
      code: 'FEE_ASSIGNMENT_NOT_FOUND',
      message: "Cette affectation n'existe pas ou a été annulée.",
    });
  }
  return held;
}

function assertNothingInvoiced({ installments }: HeldAssignment): void {
  const paid = installments.reduce((sum, { amount, left }) => sum.add(amount).sub(left), NOTHING);
  if (paid.gt(0)) {
    throw new ConflictException({
      code: 'FEE_ASSIGNMENT_PAID',
      message: 'La famille a déjà payé une partie de ce frais. Modifiez plutôt son montant.',
      paidAmount: paid.toNumber(),
    });
  }
  const invoiceIds = [...new Set(installments.flatMap(({ invoiceId }) => invoiceId ?? []))];
  if (invoiceIds.length > 0) {
    throw new ConflictException({
      code: 'FEE_ASSIGNMENT_INVOICED',
      message: "La famille a reçu une facture pour ce frais. Annulez d'abord la facture.",
      invoiceIds,
    });
  }
}

/** Gives the instalments that may still change what is left of the new amount. */
async function moveInstalments(
  tx: Prisma.TransactionClient,
  { id: assignmentId, tenantId, installments }: HeldAssignment,
  total: Prisma.Decimal,
): Promise<void> {
  const free = installments.filter(({ isFree }) => isFree);
  const invoiced = sumOf(installments.filter(({ isFree }) => !isFree));
  const rest = total.sub(invoiced);
  if (rest.lt(0)) {
    throw new ConflictException({
      code: 'FEE_AMOUNT_BELOW_INVOICED',
      message: 'Le montant ne peut pas être inférieur à ce qui est déjà facturé.',
      invoicedAmount: invoiced.toNumber(),
    });
  }
  if (free.length === 0 && rest.gt(0)) {
    await addInstalment(tx, { assignmentId, tenantId, amount: rest });
    return;
  }
  const shares = respread(
    rest,
    free.map(({ amount }) => amount),
  );
  for (const [index, { id }] of free.entries()) {
    const where = { id, tenantId };
    const amount = shares[index]!;
    // An instalment of nothing would never be paid, and would stay in the lists.
    if (amount.isZero()) await tx.feeInstallment.deleteMany({ where });
    else await tx.feeInstallment.updateMany({ where, data: { amount } });
  }
}

/** Everything was invoiced already: what is added to the fee is one more instalment. */
async function addInstalment(
  tx: Prisma.TransactionClient,
  owed: { assignmentId: string; tenantId: string; amount: Prisma.Decimal },
): Promise<void> {
  const { locale } = await tx.tenant.findUniqueOrThrow({
    where: { id: owed.tenantId },
    select: { locale: true },
  });
  await tx.feeInstallment.create({
    data: {
      ...owed,
      id: createId(),
      label: labelOfExtra(locale),
      dueDate: toDateColumn(firstDueDateAfter(await todayAt(tx, owed.tenantId))),
    },
  });
}

async function describe(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<FeeAssignmentDto> {
  const row = await tx.feeAssignment.findFirstOrThrow({
    where: { id, tenantId },
    include: ASSIGNMENT_DETAIL,
  });
  return toFeeAssignmentDto(row, await duesOf(tx, tenantId, row.installments));
}
