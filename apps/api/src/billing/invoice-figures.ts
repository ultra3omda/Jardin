import { InvoiceStatus, Prisma } from '@prisma/client';

import type { BillingDashboardStatsDto } from './dto/billing.dto';
import { dueBefore, UNPAID } from './invoice-queries';

type Db = Pick<Prisma.TransactionClient, 'invoice' | 'payment'>;

/** Always of one school: a payment does not say which one it belongs to. */
type InvoicesOfSchool = Prisma.InvoiceWhereInput & { tenantId: string };

export interface OpenInvoices {
  count: number;
  /** What is left to pay on them, once what was received is taken off. */
  balance: Prisma.Decimal;
}

const decimal = (sum: Prisma.Decimal | null): Prisma.Decimal => sum ?? new Prisma.Decimal(0);

async function openAmong(db: Db, where: Prisma.InvoiceWhereInput): Promise<OpenInvoices> {
  const [billed, received] = await Promise.all([
    db.invoice.aggregate({ where, _count: true, _sum: { amount: true } }),
    db.payment.aggregate({ where: { invoice: where }, _sum: { amount: true } }),
  ]);
  return {
    count: billed._count,
    balance: decimal(billed._sum.amount).sub(decimal(received._sum.amount)),
  };
}

/**
 * What is left to pay among the invoices of `where`, and the part of it that is
 * late. The totals of the direction, of a parent and of the dashboard all come from
 * here, so that they never disagree. `today` is the day it is at the school.
 */
export async function openInvoices(
  db: Db,
  where: InvoicesOfSchool,
  today: string,
): Promise<{ unpaid: OpenInvoices; late: OpenInvoices }> {
  const [unpaid, late] = await Promise.all([
    openAmong(db, { AND: [where, UNPAID] }),
    openAmong(db, { AND: [where, UNPAID, dueBefore(today)] }),
  ]);
  return { unpaid, late };
}

/**
 * The totals of a school: what was billed is what was received, plus what is
 * awaited, plus what is late. An invoice marked paid without a payment counts as
 * received.
 */
export async function schoolFigures(
  db: Db,
  tenantId: string,
  today: string,
): Promise<BillingDashboardStatsDto> {
  const billed = { tenantId, status: { not: InvoiceStatus.CANCELLED } };
  const paidUntraced = { tenantId, status: InvoiceStatus.PAID, payments: { none: {} } };
  const [total, received, untraced, { unpaid, late }] = await Promise.all([
    db.invoice.aggregate({ where: billed, _sum: { amount: true } }),
    db.payment.aggregate({ where: { invoice: billed }, _sum: { amount: true } }),
    db.invoice.aggregate({ where: paidUntraced, _sum: { amount: true } }),
    openInvoices(db, { tenantId }, today),
  ]);
  return {
    totalBilled: decimal(total._sum.amount).toNumber(),
    totalPaid: decimal(received._sum.amount).add(decimal(untraced._sum.amount)).toNumber(),
    totalPending: unpaid.balance.sub(late.balance).toNumber(),
    totalOverdue: late.balance.toNumber(),
    pendingCount: unpaid.count - late.count,
    overdueCount: late.count,
  };
}
