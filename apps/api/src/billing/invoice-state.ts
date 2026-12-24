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

/** The state that payments give to an invoice: what is stored each time one of them changes. */
export function statusFromPayments(
  amount: Prisma.Decimal,
  payments: Payments,
): Exclude<InvoiceState['status'], 'CANCELLED'> {
  const received = receivedOn(payments);
  if (received.gte(amount)) return InvoiceStatus.PAID;
  return received.gt(0) ? InvoiceStatus.PARTIAL : InvoiceStatus.PENDING;
}

/**
 * What an invoice is today, the only place that says it: every list, total and
 * document starts from here. `today` is the day it is at the school. An invoice
 * marked paid without a payment (an import, or the past) is settled.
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
