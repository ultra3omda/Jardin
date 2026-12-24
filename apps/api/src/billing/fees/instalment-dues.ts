import { type FeeInstallment, InstallmentStatus, InvoiceStatus, Prisma } from '@prisma/client';

import { groupBy } from '../../imports/educakids/group-by';

type Db = Pick<Prisma.TransactionClient, 'feeInstallment' | 'invoice'>;

export type InstalmentFacts = Pick<FeeInstallment, 'id' | 'amount' | 'status' | 'invoiceId'>;

export interface InstalmentDue {
  /** The invoice it is on. None when that invoice was cancelled: it can be invoiced again. */
  invoiceId: string | null;
  /** What the family still has to pay of it. */
  left: Prisma.Decimal;
  /** Neither invoiced nor paid: the direction may still change it or take it back. */
  isFree: boolean;
}

export type InstalmentRank = Pick<FeeInstallment, 'id' | 'label' | 'dueDate' | 'createdAt'>;

/** 10 for "Tranche 10". An advance has no number, and comes first. */
const numberIn = (label: string): number => Number(/\d+$/.exec(label)?.[0] ?? 0);

/**
 * Sort callback, the same order everywhere: the money received settles the first
 * that is still owed. The instalments of an invoice given more time are all due on
 * one day, hence their number.
 */
export const oldestFirst = (a: InstalmentRank, b: InstalmentRank): number =>
  a.dueDate.getTime() - b.dueDate.getTime() ||
  a.createdAt.getTime() - b.createdAt.getTime() ||
  numberIn(a.label) - numberIn(b.label) ||
  a.id.localeCompare(b.id);

const NOTHING = new Prisma.Decimal(0);
/** An invoice may be marked paid without a payment: an import, or by hand. */
const EVERYTHING = new Prisma.Decimal(Infinity);

/**
 * What is left to pay on each instalment, the only place that says it. An instalment
 * follows its invoice: it is settled with it, and what was received on a partly
 * paid invoice settles its instalments from the oldest to the latest.
 */
export async function duesOf(
  db: Db,
  tenantId: string,
  instalments: readonly InstalmentFacts[],
): Promise<Map<string, InstalmentDue>> {
  const invoiceIds = [...new Set(instalments.flatMap(({ invoiceId }) => invoiceId ?? []))];
  const invoiced = await duesOnInvoices(db, tenantId, invoiceIds);
  return new Map(
    instalments.map(({ id, amount, status }) => {
      const isPaid = status === InstallmentStatus.PAID;
      const { invoiceId, left } = invoiced.get(id) ?? { invoiceId: null, left: amount };
      const isFree = !isPaid && invoiceId === null;
      return [id, { invoiceId, left: isPaid ? NOTHING : left, isFree }];
    }),
  );
}

type DueOnInvoice = Omit<InstalmentDue, 'isFree'>;

async function duesOnInvoices(
  db: Db,
  tenantId: string,
  invoiceIds: string[],
): Promise<Map<string, DueOnInvoice>> {
  if (invoiceIds.length === 0) return new Map();
  const [invoices, instalments] = await Promise.all([
    db.invoice.findMany({
      where: { tenantId, id: { in: invoiceIds }, status: { not: InvoiceStatus.CANCELLED } },
      select: { id: true, status: true, payments: { select: { amount: true } } },
    }),
    db.feeInstallment.findMany({
      where: { tenantId, invoiceId: { in: invoiceIds } },
      select: {
        id: true,
        label: true,
        dueDate: true,
        createdAt: true,
        amount: true,
        invoiceId: true,
      },
    }),
  ]);

  const byInvoice = groupBy([...instalments].sort(oldestFirst), ({ invoiceId }) => invoiceId);
  const dues = new Map<string, DueOnInvoice>();
  for (const { id: invoiceId, status, payments } of invoices) {
    let received =
      status === InvoiceStatus.PAID
        ? EVERYTHING
        : payments.reduce((sum, { amount }) => sum.add(amount), NOTHING);
    for (const { id, amount } of byInvoice.get(invoiceId) ?? []) {
      const settled = Prisma.Decimal.min(received, amount);
      received = received.sub(settled);
      dues.set(id, { invoiceId, left: amount.sub(settled) });
    }
  }
  return dues;
}
