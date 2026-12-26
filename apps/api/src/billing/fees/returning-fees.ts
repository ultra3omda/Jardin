import { createId } from '@paralleldrive/cuid2';
import { FeeAssignmentStatus, Prisma } from '@prisma/client';
import { z } from 'zod';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import { todayAt } from '../../attendance/classroom/school-clock';
import type { OwedAgainDto } from './dto/open-balance.dto';
import { stillInCatalogue } from './fee-type-lookup';
import { type HeldAssignment, holdAssignments } from './held-assignments';
import { refreshAssignmentStatus } from './installment-ledger';

const takenBackSchema = z.object({
  assignmentId: z.string(),
  feeTypeId: z.string(),
  feeName: z.string(),
  /** What the fee came to afterwards: zero when nothing was left of it. */
  totalAmount: z.number(),
  installments: z.array(z.object({ label: z.string(), dueDate: z.string(), amount: z.number() })),
});
const archivingSchema = z.object({ takenBack: z.array(takenBackSchema) });

/** What the archiving of a pupil cancelled of a fee: its trace is what keeps it. */
export type TakenBackFee = z.infer<typeof takenBackSchema>;

/** What comes back, and the assignment as the archiving had left it. */
interface Returning {
  fee: TakenBackFee;
  assignment: HeldAssignment;
}

/**
 * Gives a pupil who is back the instalments that their archiving had cancelled, with their
 * label, amount and day. `archiving` is what its trace says. Null when nothing comes back.
 */
export async function giveBackFees(
  tx: Prisma.TransactionClient,
  tenantId: string,
  archiving: Prisma.JsonValue | undefined,
): Promise<OwedAgainDto | null> {
  const trace = archivingSchema.safeParse(archiving);
  if (!trace.success) return null;
  const returning = await unchangedSince(tx, tenantId, trace.data.takenBack);
  if (returning.length === 0) return null;
  for (const each of returning) await giveBack(tx, tenantId, each);

  const installments = returning.flatMap(({ fee }) => fee.installments);
  const today = await todayAt(tx, tenantId);
  return {
    count: installments.length,
    amount: sumOf(installments).toNumber(),
    late: installments.filter(({ dueDate }) => dueDate < today).length,
  };
}

/** Without those that were given another amount, taken back or deleted since: that was decided. */
async function unchangedSince(
  tx: Prisma.TransactionClient,
  tenantId: string,
  fees: TakenBackFee[],
): Promise<Returning[]> {
  const feeTypeIds = fees.map(({ feeTypeId }) => feeTypeId);
  const catalogue = await stillInCatalogue(tx, tenantId, feeTypeIds);
  const held = await holdAssignments(tx, tenantId, {
    id: { in: fees.map(({ assignmentId }) => assignmentId) },
  });
  const assignments = new Map(held.map((assignment) => [assignment.id, assignment]));
  return fees.flatMap((fee) => {
    const assignment = assignments.get(fee.assignmentId);
    if (!assignment || !catalogue.has(fee.feeTypeId)) return [];
    return totalOf(assignment) === fee.totalAmount ? [{ fee, assignment }] : [];
  });
}

const isCancelled = ({ status }: HeldAssignment): boolean =>
  status === FeeAssignmentStatus.CANCELLED;

/** A fee that was cancelled keeps its total, but comes to nothing. */
const totalOf = (assignment: HeldAssignment): number =>
  isCancelled(assignment) ? 0 : assignment.totalAmount.toNumber();

async function giveBack(
  tx: Prisma.TransactionClient,
  tenantId: string,
  { fee: { installments }, assignment }: Returning,
): Promise<void> {
  const { id: assignmentId, totalAmount } = assignment;
  await tx.feeInstallment.createMany({
    data: installments.map(({ label, dueDate, amount }) => ({
      id: createId(),
      tenantId,
      assignmentId,
      label,
      dueDate: toDateColumn(dueDate),
      amount,
    })),
  });
  await tx.feeAssignment.updateMany({
    where: { id: assignmentId, tenantId },
    data: isCancelled(assignment)
      ? { status: FeeAssignmentStatus.DUE }
      : { totalAmount: totalAmount.add(sumOf(installments)) },
  });
  await refreshAssignmentStatus(tx, tenantId, assignmentId);
}

const sumOf = (installments: TakenBackFee['installments']): Prisma.Decimal =>
  installments.reduce((sum, { amount }) => sum.add(amount), new Prisma.Decimal(0));
