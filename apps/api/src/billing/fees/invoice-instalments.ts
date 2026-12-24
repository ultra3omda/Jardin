import type { Locale } from '@ecole-saas/shared';
import { Prisma } from '@prisma/client';

import type { AuditEvent } from '../../common/audit/audit-trail.service';
import { groupBy } from '../../imports/educakids/group-by';
import { createInvoices, type NewInvoice } from '../invoice-writer';
import { type HeldAssignment, type HeldInstalment, isPupilOfToday } from './held-assignments';
import { oldestFirst } from './instalment-dues';

/** An invoice, and what it bills: all that a pupil owes for one day. */
export interface InvoicedDay {
  studentId: string;
  /** Still at the school: their parents are told. */
  isCurrent: boolean;
  invoiceId: string;
  installmentIds: string[];
  amount: Prisma.Decimal;
  dueDate: Date;
}

interface Line {
  assignment: HeldAssignment;
  instalment: HeldInstalment;
}

export const amountOf = (invoiced: readonly InvoicedDay[]): number =>
  invoiced.reduce((sum, { amount }) => sum.add(amount), new Prisma.Decimal(0)).toNumber();

/** What the journal of the school keeps of these invoices. */
export const invoicedEvent = (invoiced: readonly InvoicedDay[]): AuditEvent => ({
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
 * Invoices these instalments: one invoice per pupil and per due day, with one line per
 * instalment, so that an invoice is late when what it bills is. Their numbers follow the
 * days. Those already invoiced, paid or worth nothing are left as they are, so that a
 * second request changes nothing.
 */
export async function invoiceInstalments(
  tx: Prisma.TransactionClient,
  tenantId: string,
  held: readonly HeldAssignment[],
  wanted: ReadonlySet<string>,
): Promise<InvoicedDay[]> {
  const lines = held
    .flatMap((assignment) =>
      assignment.installments.map((instalment) => ({ assignment, instalment })),
    )
    .filter(({ instalment }) => wanted.has(instalment.id) && mayBeInvoiced(instalment))
    .sort((a, b) => oldestFirst(a.instalment, b.instalment));
  if (lines.length === 0) return [];

  const { locale } = await tx.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { locale: true },
  });
  const days = [...groupBy(lines, dayOfPupil).values()];
  const invoices = await createInvoices(
    tx,
    tenantId,
    days.map((day) => invoiceOf(day, locale)),
  );
  const invoiced = days.map((day, rank) => {
    const [{ assignment, instalment }] = day as [Line];
    return {
      studentId: assignment.studentId,
      isCurrent: isPupilOfToday(assignment),
      invoiceId: invoices[rank]!.id,
      installmentIds: day.map((line) => line.instalment.id),
      amount: invoices[rank]!.amount,
      dueDate: instalment.dueDate,
    };
  });
  await linkInstalments(tx, tenantId, invoiced);
  return invoiced;
}

const dayOfPupil = ({ assignment, instalment }: Line): string =>
  `${assignment.studentId} ${instalment.dueDate.toISOString()}`;

/** What a pupil owes for one day, whatever the fees. */
function invoiceOf(lines: readonly Line[], locale: Locale): NewInvoice {
  const [{ assignment, instalment }] = lines as readonly [Line];
  const { studentId, feeTypeId } = assignment;
  const isOneFee = lines.every((line) => line.assignment.feeTypeId === feeTypeId);
  return {
    studentId,
    currency: FEE_CURRENCY,
    feeTypeId: isOneFee ? feeTypeId : null,
    title: titleOf(lines, locale),
    dueDate: instalment.dueDate,
    lines: lines.map((line) => ({
      label: `${line.assignment.feeType.name} — ${line.instalment.label}`,
      quantity: 1,
      unitPrice: line.instalment.amount,
    })),
  };
}

async function linkInstalments(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiced: readonly InvoicedDay[],
): Promise<void> {
  const ids = invoiced.flatMap(({ installmentIds }) => installmentIds);
  const invoiceIds = invoiced.flatMap(({ installmentIds, invoiceId }) =>
    installmentIds.map(() => invoiceId),
  );
  await tx.$executeRaw`
    UPDATE "fee_installments" AS billed SET "invoiceId" = link."invoiceId"
    FROM unnest(${ids}::text[], ${invoiceIds}::text[]) AS link("id", "invoiceId")
    WHERE billed."id" = link."id" AND billed."tenantId" = ${tenantId}`;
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
