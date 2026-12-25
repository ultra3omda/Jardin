import { NotFoundException } from '@nestjs/common';
import { FeeAssignmentStatus, type FeeInstallment, Prisma, StudentStatus } from '@prisma/client';

import { duesOf, type InstalmentDue, oldestFirst } from './instalment-dues';
import { lockAssignments } from './installment-ledger';

const DETAIL = {
  installments: true,
  feeType: { select: { name: true } },
  student: { select: { firstName: true, lastName: true, status: true, deletedAt: true } },
} satisfies Prisma.FeeAssignmentInclude;

/** An instalment with what is left to pay of it, and the invoice it stands on. */
export type HeldInstalment = Omit<FeeInstallment, 'invoiceId'> & InstalmentDue;
export type HeldAssignment = Omit<
  Prisma.FeeAssignmentGetPayload<{ include: typeof DETAIL }>,
  'installments'
> & { installments: HeldInstalment[] };

/**
 * Reads assignments and their instalments, from the oldest to the latest, and keeps
 * them as they are until the end of the transaction: whoever wants to invoice, pay
 * or change them waits. Only what is read here may decide what is written.
 */
export async function holdAssignments(
  tx: Prisma.TransactionClient,
  tenantId: string,
  where: Prisma.FeeAssignmentWhereInput,
): Promise<HeldAssignment[]> {
  const found = await tx.feeAssignment.findMany({
    where: { ...where, tenantId },
    select: { id: true },
  });
  if (found.length === 0) return [];
  const ids = found.map(({ id }) => id);
  await lockAssignments(tx, tenantId, ids);

  const assignments = await tx.feeAssignment.findMany({
    where: { tenantId, id: { in: ids } },
    include: DETAIL,
  });
  const dues = await duesOf(
    tx,
    tenantId,
    assignments.flatMap(({ installments }) => installments),
  );
  return assignments.map((assignment) => ({
    ...assignment,
    installments: [...assignment.installments]
      .sort(oldestFirst)
      .map((each) => ({ ...each, ...dues.get(each.id)! })),
  }));
}

export const feeAssignmentNotFound = (): NotFoundException =>
  new NotFoundException({
    code: 'FEE_ASSIGNMENT_NOT_FOUND',
    message: "Cette affectation n'existe pas ou a été annulée.",
  });

/** A single one, held in the same way. One that was taken back is only found when asked for. */
export async function holdAssignment(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
  { mayBeCancelled = false } = {},
): Promise<HeldAssignment> {
  const [held] = await holdAssignments(tx, tenantId, { id });
  if (!held || (held.status === FeeAssignmentStatus.CANCELLED && !mayBeCancelled)) {
    throw feeAssignmentNotFound();
  }
  return held;
}

/** Still at the school: the others are neither written to nor given another fee. */
export const isPupilOfToday = ({ student }: HeldAssignment): boolean =>
  student.deletedAt === null && student.status === StudentStatus.ACTIVE;

/** Whether the family received an invoice for it, or paid some of it. */
export const isInvoiced = ({ installments }: HeldAssignment): boolean =>
  installments.some(({ isFree }) => !isFree);

/** Takes back what these pupils owe. Never an assignment that was invoiced. */
export async function cancelHeld(
  tx: Prisma.TransactionClient,
  tenantId: string,
  held: readonly HeldAssignment[],
): Promise<void> {
  const ids = held.map(({ id }) => id);
  await tx.feeInstallment.deleteMany({ where: { tenantId, assignmentId: { in: ids } } });
  await tx.feeAssignment.updateMany({
    where: { tenantId, id: { in: ids } },
    data: { status: FeeAssignmentStatus.CANCELLED },
  });
}
