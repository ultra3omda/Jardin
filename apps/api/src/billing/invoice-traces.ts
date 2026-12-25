import type { Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import type { InvoiceWithDetail } from './invoice-response';

/** Which invoice it is, for whoever reads the journal. */
export const nameOf = ({ id: invoiceId, number: invoiceNumber, studentId }: InvoiceWithDetail) => ({
  invoiceId,
  invoiceNumber,
  studentId,
});

/** What the journal keeps of an invoice. */
export function factsOf(invoice: InvoiceWithDetail): Prisma.InputJsonObject {
  const { title, amount, dueDate } = invoice;
  return {
    ...nameOf(invoice),
    title,
    amount: amount.toNumber(),
    dueDate: fromDateColumn(dueDate),
  };
}
