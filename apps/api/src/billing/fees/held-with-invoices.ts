import type { FeeInstallment, Prisma } from '@prisma/client';

import { lockInvoice } from '../invoice-lock';
import type { InvoiceWithDetail } from '../invoice-response';
import { type HeldAssignment, holdAssignment } from './held-assignments';
import { lockAssignments } from './installment-ledger';

/** Beyond that, somebody is invoicing the same fee over and over: they had better talk. */
const MOST_TRIES = 3;

/** An instalment of another fee of the pupil. */
export type OtherInstalment = Pick<FeeInstallment, 'amount' | 'dueDate'>;

interface HeldInvoices {
  /** The invoices a fee is on, the first due first. */
  invoices: InvoiceWithDetail[];
  /** What they hold beside it. */
  others: OtherInstalment[];
}

export interface HeldWithInvoices extends HeldInvoices {
  held: HeldAssignment;
  /** The invoices it is on that are not held. */
  missed: string[];
}

/** A fee, taken back already or not, without the invoices it is on. */
export async function holdAlone(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<HeldWithInvoices> {
  const held = await holdAssignment(tx, tenantId, id, { mayBeCancelled: true });
  const missed = new Set(held.installments.flatMap(({ invoiceId }) => invoiceId ?? []));
  return { held, invoices: [], others: [], missed: [...missed] };
}

/**
 * A fee and the invoices it is on. One may be born after they were looked for and before the fee
 * is held. It is too late to hold that one then, since the invoices come first: everything is let
 * go, and looked for again.
 *
 * A savepoint, and not one transaction after the other: a request may already be in one, and only
 * this lets go of what is held.
 */
export async function holdWithInvoices(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<HeldWithInvoices> {
  await tx.$executeRaw`SAVEPOINT nothing_held`;
  for (let tries = 1; ; tries += 1) {
    const { invoices, others } = await holdInvoicesOf(tx, tenantId, id);
    const { held, missed: standing } = await holdAlone(tx, tenantId, id);
    const missed = standing.filter((each) => !invoices.some((invoice) => invoice.id === each));
    if (missed.length === 0 || tries === MOST_TRIES) return { held, invoices, others, missed };
    await tx.$executeRaw`ROLLBACK TO SAVEPOINT nothing_held`;
  }
}

/**
 * The invoices a fee is on, with all the fees they bill: nobody changes them until the end of the
 * transaction. One order for everybody, the invoices first: whoever records a payment meanwhile
 * waits, and nobody waits in a circle.
 */
async function holdInvoicesOf(
  tx: Prisma.TransactionClient,
  tenantId: string,
  assignmentId: string,
): Promise<HeldInvoices> {
  const billed = await tx.feeInstallment.findMany({
    where: { tenantId, assignmentId },
    select: { invoiceId: true },
  });
  const invoiceIds = [...new Set(billed.flatMap(({ invoiceId }) => invoiceId ?? []))].sort();
  const invoices: InvoiceWithDetail[] = [];
  for (const invoiceId of invoiceIds) invoices.push(await lockInvoice(tx, tenantId, invoiceId));

  const together = await tx.feeInstallment.findMany({
    where: { tenantId, invoiceId: { in: invoiceIds } },
    select: { assignmentId: true, amount: true, dueDate: true },
  });
  const fees = new Set([assignmentId, ...together.map((instalment) => instalment.assignmentId)]);
  await lockAssignments(tx, tenantId, [...fees]);
  return {
    invoices: invoices.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()),
    others: together.filter((instalment) => instalment.assignmentId !== assignmentId),
  };
}
