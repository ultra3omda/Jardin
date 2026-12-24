import type { Locale } from '@ecole-saas/shared';
import { Prisma } from '@prisma/client';

import type { AuditEvent } from '../../common/audit/audit-trail.service';
import { groupBy } from '../../imports/educakids/group-by';
import { createInvoice } from '../invoice-writer';
import { type HeldAssignment, type HeldInstalment, isPupilOfToday } from './held-assignments';
import { oldestFirst } from './instalment-dues';

export interface InvoicedPupil {
  studentId: string;
  /** Still at the school: their parents are told. */
  isCurrent: boolean;
  invoiceId: string;
  installmentIds: string[];
  amount: Prisma.Decimal;
}

interface Line {
  assignment: HeldAssignment;
  instalment: HeldInstalment;
}

export const amountOf = (invoiced: readonly InvoicedPupil[]): number =>
  invoiced.reduce((sum, { amount }) => sum.add(amount), new Prisma.Decimal(0)).toNumber();

/** What the journal of the school keeps of these invoices. */
export const invoicedEvent = (invoiced: readonly InvoicedPupil[]): AuditEvent => ({
  action: 'fee.invoiced',
  resource: 'fee_installment',
  metadata: {
    invoiceIds: invoiced.map(({ invoiceId }) => invoiceId),
    installmentIds: invoiced.flatMap(({ installmentIds }) => installmentIds),
    amount: amountOf(invoiced),
  },
});

/** Schools bill in dinars: a fee has no currency of its own. */
export const FEE_CURRENCY = 'TND';

/** Beyond this, a title only says the first and the last instalment. */
const LONGEST_LIST = 3;

/** Not on an invoice yet, and worth one. */
export const mayBeInvoiced = ({ isFree, left }: HeldInstalment): boolean => isFree && left.gt(0);

/**
 * Invoices these instalments: one invoice per pupil, with one line per instalment.
 * Those already invoiced, paid or worth nothing are left as they are, so that a second
 * request changes nothing.
 */
export async function invoiceInstalments(
  tx: Prisma.TransactionClient,
  tenantId: string,
  held: readonly HeldAssignment[],
  wanted: ReadonlySet<string>,
): Promise<InvoicedPupil[]> {
  const { locale } = await tx.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { locale: true },
  });
  const lines = held.flatMap((assignment) =>
    assignment.installments
      .filter((instalment) => wanted.has(instalment.id) && mayBeInvoiced(instalment))
      .map((instalment) => ({ assignment, instalment })),
  );

  const invoiced: InvoicedPupil[] = [];
  for (const ofPupil of groupBy(lines, ({ assignment }) => assignment.studentId).values()) {
    invoiced.push(await invoicePupil(tx, tenantId, ofPupil, locale));
  }
  return invoiced;
}

async function invoicePupil(
  tx: Prisma.TransactionClient,
  tenantId: string,
  unsorted: readonly Line[],
  locale: Locale,
): Promise<InvoicedPupil> {
  const lines = [...unsorted].sort((a, b) => oldestFirst(a.instalment, b.instalment));
  const { assignment } = lines[0]!;
  const { studentId, feeTypeId } = assignment;
  const isOneFee = lines.every((line) => line.assignment.feeTypeId === feeTypeId);
  const invoice = await createInvoice(tx, {
    tenantId,
    studentId,
    currency: FEE_CURRENCY,
    feeTypeId: isOneFee ? feeTypeId : null,
    title: titleOf(lines, locale),
    dueDate: lines.at(-1)!.instalment.dueDate,
    lines: lines.map((line) => ({
      label: `${line.assignment.feeType.name} — ${line.instalment.label}`,
      quantity: 1,
      unitPrice: line.instalment.amount,
    })),
  });

  const installmentIds = lines.map(({ instalment }) => instalment.id);
  await tx.feeInstallment.updateMany({
    where: { tenantId, id: { in: installmentIds } },
    data: { invoiceId: invoice.id },
  });
  const { id: invoiceId, amount } = invoice;
  return { studentId, isCurrent: isPupilOfToday(assignment), invoiceId, installmentIds, amount };
}

/** "Scolarité — Avance et Tranche 1", or the names of the fees when there are several. */
function titleOf(lines: readonly Line[], locale: Locale): string {
  const fees = [...new Set(lines.map(({ assignment }) => assignment.feeType.name))];
  const list = new Intl.ListFormat(locale);
  if (fees.length > 1) return list.format(fees);
  const labels = lines.map(({ instalment }) => instalment.label);
  const parts =
    labels.length > LONGEST_LIST ? `${labels[0]} … ${labels.at(-1)}` : list.format(labels);
  return `${fees[0]} — ${parts}`;
}
