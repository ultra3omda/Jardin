import { FeeAssignmentStatus, InstallmentStatus, Prisma } from '@prisma/client';

import { deriveAssignmentStatus } from './fee-installment.util';

/** Settled, still owed (reopened or partly paid), or cancelled. */
export type InvoiceState = 'PAID' | 'OPEN' | 'CANCELLED';

interface InvoiceChange {
  tenantId: string;
  invoiceId: string;
  state: InvoiceState;
}

/** A cancelled invoice frees its instalments: they can be invoiced again. */
const INSTALLMENT_CHANGE: Record<InvoiceState, Prisma.FeeInstallmentUncheckedUpdateManyInput> = {
  PAID: { status: InstallmentStatus.PAID },
  OPEN: { status: InstallmentStatus.PENDING },
  CANCELLED: { status: InstallmentStatus.PENDING, invoiceId: null },
};

/**
 * Moves the instalments of an invoice, then the fee they belong to, to the state
 * of that invoice. Call it in the transaction that changes the invoice, each time
 * it is settled, reopened or cancelled; an invoice made by hand has no instalment
 * and nothing happens.
 */
export async function syncInstallmentsWithInvoice(
  tx: Prisma.TransactionClient,
  { tenantId, invoiceId, state }: InvoiceChange,
): Promise<void> {
  const installments = await tx.feeInstallment.findMany({
    where: { tenantId, invoiceId },
    select: { assignmentId: true },
  });
  if (installments.length === 0) return;

  const assignmentIds = [...new Set(installments.map((i) => i.assignmentId))].sort();
  await lockAssignments(tx, tenantId, assignmentIds);
  await tx.feeInstallment.updateMany({
    where: { tenantId, invoiceId },
    data: INSTALLMENT_CHANGE[state],
  });
  for (const assignmentId of assignmentIds) {
    await refreshAssignmentStatus(tx, tenantId, assignmentId);
  }
}

/**
 * Two instalments of one fee settled at the same moment would each read the
 * other as unpaid. One order for everybody, so that nobody waits in a circle: by id,
 * and after the invoices and the till.
 */
export async function lockAssignments(
  tx: Prisma.TransactionClient,
  tenantId: string,
  ids: string[],
): Promise<void> {
  await tx.$queryRaw`
    SELECT id FROM fee_assignments
    WHERE "tenantId" = ${tenantId} AND id IN (${Prisma.join(ids)})
    ORDER BY id
    FOR UPDATE`;
}

/** Derives the status of a fee from its instalments. A cancelled fee stays cancelled. */
export async function refreshAssignmentStatus(
  tx: Prisma.TransactionClient,
  tenantId: string,
  assignmentId: string,
): Promise<void> {
  const installments = await tx.feeInstallment.findMany({
    where: { tenantId, assignmentId },
    select: { amount: true, status: true },
  });
  const sum = (rows: typeof installments) =>
    rows.reduce((total, row) => total.add(row.amount), new Prisma.Decimal(0)).toNumber();
  const status = deriveAssignmentStatus(
    sum(installments),
    sum(installments.filter((i) => i.status === InstallmentStatus.PAID)),
  );
  await tx.feeAssignment.updateMany({
    where: { id: assignmentId, tenantId, status: { not: FeeAssignmentStatus.CANCELLED } },
    data: { status },
  });
}
