/**
 * The rule of `invoiceStateOf`, as the database reads it. What is stored tells
 * that an invoice is settled or cancelled; the payments and the day tell the rest.
 */
import { matchesSearch } from '@ecole-saas/shared';
import { InvoiceStatus, Prisma } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { InvoiceFilter, type InvoiceQueryDto } from './dto/invoice-query.dto';
import { numberLike } from './invoice-number';

type Db = Pick<Prisma.TransactionClient, 'student'>;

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

async function pupilsNamed(db: Db, tenantId: string, typed: string): Promise<string[]> {
  const pupils = await db.student.findMany({
    where: { tenantId },
    select: { id: true, firstName: true, lastName: true },
  });
  // Matched here: ILIKE does not see through accents, and takes "_" for any letter.
  return pupils
    .filter(({ firstName, lastName }) => matchesSearch(`${firstName} ${lastName}`, typed))
    .map(({ id }) => id);
}

/** What was typed: a number, whole or its last figures, else the name of a pupil. */
async function matching(
  db: Db,
  tenantId: string,
  typed: string,
): Promise<Prisma.InvoiceWhereInput> {
  const number = numberLike(typed);
  return number ? { number } : { studentId: { in: await pupilsNamed(db, tenantId, typed) } };
}

function dueBetween({ from, to }: Pick<InvoiceQueryDto, 'from' | 'to'>): Prisma.InvoiceWhereInput {
  // Older due dates hold a time.
  const endOfDay = to && new Date(`${to}T23:59:59.999Z`);
  return {
    dueDate: { ...(from && { gte: toDateColumn(from) }), ...(endOfDay && { lte: endOfDay }) },
  };
}

export async function invoicesMatching(
  db: Db,
  tenantId: string,
  { status, search, studentId, classId, from, to }: InvoiceQueryDto,
  today: string,
): Promise<Prisma.InvoiceWhereInput> {
  return {
    tenantId,
    AND: [
      status ? showing(status, today) : {},
      search?.trim() ? await matching(db, tenantId, search) : {},
      studentId ? { studentId } : {},
      classId ? { student: { classId } } : {},
      from || to ? dueBetween({ from, to }) : {},
    ],
  };
}
