/**
 * The rule of `invoiceStateOf`, as the database reads it. What is stored tells
 * that an invoice is settled or cancelled; the payments and the day tell the rest.
 */
import { InvoiceStatus, Prisma } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { namedLike } from '../students/student-visibility';
import { InvoiceFilter, type InvoiceQueryDto } from './dto/invoice-query.dto';
import { numberLike } from './invoice-number';

/** Something is left to pay. "Late" is no longer stored, but older rows may say it. */
export const UNPAID = {
  status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
} satisfies Prisma.InvoiceWhereInput;

/** Due before `today`, the day it is at the school. */
export const dueBefore = (today: string): Prisma.InvoiceWhereInput => ({
  dueDate: { lt: toDateColumn(today) },
});

/** The invoices that show a state: one that is late and partly paid shows both. */
function showing(filter: InvoiceFilter, today: string): Prisma.InvoiceWhereInput {
  switch (filter) {
    case InvoiceFilter.PENDING:
      return { ...UNPAID, payments: { none: {} }, NOT: dueBefore(today) };
    case InvoiceFilter.PARTIAL:
      return { ...UNPAID, payments: { some: {} } };
    case InvoiceFilter.OVERDUE:
      return { ...UNPAID, ...dueBefore(today) };
    case InvoiceFilter.UNPAID:
      return UNPAID;
    case InvoiceFilter.PAID:
      return { status: InvoiceStatus.PAID };
    case InvoiceFilter.CANCELLED:
      return { status: InvoiceStatus.CANCELLED };
  }
}

/** What was typed: a number, whole or its last figures, else the name of a pupil. */
function matching(search: string): Prisma.InvoiceWhereInput {
  const number = numberLike(search);
  return number ? { number } : { student: namedLike(search) };
}

function dueBetween({ from, to }: Pick<InvoiceQueryDto, 'from' | 'to'>): Prisma.InvoiceWhereInput {
  // Older due dates hold a time.
  const endOfDay = to && new Date(`${to}T23:59:59.999Z`);
  return {
    dueDate: { ...(from && { gte: toDateColumn(from) }), ...(endOfDay && { lte: endOfDay }) },
  };
}

export function invoicesMatching(
  tenantId: string,
  { status, search, studentId, classId, from, to }: InvoiceQueryDto,
  today: string,
): Prisma.InvoiceWhereInput {
  return {
    tenantId,
    AND: [
      status ? showing(status, today) : {},
      search?.trim() ? matching(search) : {},
      studentId ? { studentId } : {},
      classId ? { student: { classId } } : {},
      from || to ? dueBetween({ from, to }) : {},
    ],
  };
}
