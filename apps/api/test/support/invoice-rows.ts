/** Invoices and payments written straight into the test database, as they may be found there. */
import { createId } from '@paralleldrive/cuid2';
import { type Invoice, type Prisma, type Tenant } from '@prisma/client';

import type { SchoolHarness } from './school-harness';

/** A day the calendar has long left behind, and one that is far ahead. */
export const LONG_AGO = '2020-01-15';
export const FAR_AHEAD = '2099-01-15';

interface InvoiceRow extends Partial<Prisma.InvoiceUncheckedCreateInput> {
  amount?: number;
  /** What was received on it, in order. */
  paid?: number[];
  dueOn?: string;
}

export function addInvoice(
  harness: SchoolHarness,
  school: Tenant,
  { amount = 100, paid = [], dueOn = FAR_AHEAD, ...data }: InvoiceRow = {},
): Promise<Invoice> {
  return harness.prisma.invoice.create({
    data: {
      id: createId(),
      tenantId: school.id,
      title: 'Scolarité',
      amount,
      dueDate: new Date(dueOn),
      items: { create: { label: 'Scolarité', quantity: 1, unitPrice: amount, amount } },
      payments: { create: paid.map((part) => ({ amount: part, method: 'cheque' })) },
      ...data,
    },
  });
}
