/** Invoices and payments written straight into the test database, as they may be found there. */
import { currentSchoolYear } from '@ecole-saas/shared';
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

/** A fee of one instalment, billed by `invoice`. */
export async function addInstalment(
  { prisma }: SchoolHarness,
  { id: invoiceId, tenantId, studentId }: Invoice,
  amount: number,
  { dueOn = FAR_AHEAD } = {},
): Promise<{ assignmentId: string; installmentId: string }> {
  if (!studentId) throw new Error('An instalment belongs to a pupil');
  const schoolYear = currentSchoolYear();
  const [feeTypeId, assignmentId, installmentId] = [createId(), createId(), createId()];
  await prisma.feeType.create({
    data: {
      id: feeTypeId,
      tenantId,
      name: 'Scolarité',
      category: 'STANDARD',
      schoolYear,
      defaultAmount: amount,
    },
  });
  await prisma.feeAssignment.create({
    data: { id: assignmentId, tenantId, studentId, feeTypeId, schoolYear, totalAmount: amount },
  });
  await prisma.feeInstallment.create({
    data: {
      id: installmentId,
      tenantId,
      assignmentId,
      label: 'Tranche 1',
      dueDate: new Date(dueOn),
      amount,
      invoiceId,
    },
  });
  return { assignmentId, installmentId };
}
