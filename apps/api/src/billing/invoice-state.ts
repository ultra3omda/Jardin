import { InvoiceStatus, Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';

type Payments = readonly { amount: Prisma.Decimal }[];

export interface InvoiceFacts {
  amount: Prisma.Decimal;
  /** As stored: it alone tells that an invoice is cancelled, or was marked paid by hand. */
  status: InvoiceStatus;
  dueDate: Date;
  payments: Payments;
}

export interface InvoiceState {
  /** Never "late": an invoice that is late can be partly paid too. */
  status: Exclude<InvoiceStatus, 'OVERDUE'>;
  paidAmount: Prisma.Decimal;
  /** What the family still owes. */
  balance: Prisma.Decimal;
  isOverdue: boolean;
}

const NOTHING = new Prisma.Decimal(0);

export const receivedOn = (payments: Payments): Prisma.Decimal =>
  payments.reduce((sum, { amount }) => sum.add(amount), NOTHING);

/** The state that payments give to an invoice. */
function statusFromPayments(
  amount: Prisma.Decimal,
  payments: Payments,
): Exclude<InvoiceState['status'], 'CANCELLED'> {
  const received = receivedOn(payments);
  if (received.gte(amount)) return InvoiceStatus.PAID;
  return received.gt(0) ? InvoiceStatus.PARTIAL : InvoiceStatus.PENDING;
}

/** What is stored on an invoice once its payments have changed: it is paid on the day of the last. */
export function settlementOf(
  amount: Prisma.Decimal,
  payments: readonly { amount: Prisma.Decimal; paidAt: Date }[],
): { status: ReturnType<typeof statusFromPayments>; paidAt: Date | null } {
  const status = statusFromPayments(amount, payments);
  if (status !== InvoiceStatus.PAID || payments.length === 0) return { status, paidAt: null };
  const last = Math.max(...payments.map(({ paidAt }) => paidAt.getTime()));
  return { status, paidAt: new Date(last) };
}

/**
 * What an invoice is today: every one that is shown or printed starts from here. The
 * totals and the filters of the lists read the same rule in the database. Whoever changes
 * it here changes `invoice-queries.ts` too: `invoice-one-rule.e2e-spec.ts` compares both.
 * `today` is the day it is at the school. An invoice marked paid without a payment (an
 * import, or the past) is settled.
 */
export function invoiceStateOf(invoice: InvoiceFacts, today: string): InvoiceState {
  const { amount, dueDate, payments } = invoice;
  const received = receivedOn(payments);
  if (invoice.status === InvoiceStatus.CANCELLED) {
    return { status: invoice.status, paidAmount: received, balance: NOTHING, isOverdue: false };
  }

  const status =
    invoice.status === InvoiceStatus.PAID ? invoice.status : statusFromPayments(amount, payments);
  if (status === InvoiceStatus.PAID) {
    const paidAmount = payments.length === 0 ? amount : received;
    return { status, paidAmount, balance: NOTHING, isOverdue: false };
  }
  return {
    status,
    paidAmount: received,
    balance: amount.sub(received),
    isOverdue: fromDateColumn(dueDate) < today,
  };
}
