import { BadRequestException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { InvoiceStatus, Prisma } from '@prisma/client';

import { todayAt } from '../attendance/classroom/school-clock';
import { HIGHEST_AMOUNT, MILLIMES } from '../common/validation/is-amount';
import { takeInvoiceNumbers } from './invoice-number';
import { INVOICE_DETAIL, type InvoiceWithDetail } from './invoice-response';

export interface NewInvoiceLine {
  label: string;
  quantity: number;
  unitPrice: Prisma.Decimal | number;
}

export interface NewInvoice {
  studentId: string | null;
  title: string;
  dueDate: Date;
  lines: NewInvoiceLine[];
  currency?: string;
  notes?: string | null;
  feeTypeId?: string | null;
}

/**
 * Writes invoices and their lines in the caller's transaction, and numbers them in the
 * order given. Every invoice goes through here, whether typed by the direction or made
 * from instalments, so that its total is always the sum of its lines, to the millime,
 * and that the numbers of a school follow each other.
 *
 * A few statements, however many invoices: whoever writes another one waits for the end.
 */
export async function createInvoices(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoices: readonly NewInvoice[],
): Promise<{ id: string; amount: Prisma.Decimal }[]> {
  if (invoices.length === 0) return [];
  const drawnUp = invoices.map(({ lines, ...invoice }) => ({
    ...invoice,
    ...addUp(lines),
    id: createId(),
  }));

  const year = Number((await todayAt(tx, tenantId)).split('-')[0]);
  const numbers = await takeInvoiceNumbers(tx, { tenantId, year }, invoices.length);
  await tx.invoice.createMany({
    data: drawnUp.map(({ id, studentId, title, amount, dueDate, ...invoice }, rank) => ({
      id,
      tenantId,
      number: numbers[rank],
      studentId,
      feeTypeId: invoice.feeTypeId ?? null,
      title,
      amount,
      currency: invoice.currency ?? 'TND',
      status: InvoiceStatus.PENDING,
      dueDate,
      notes: invoice.notes ?? null,
    })),
  });
  await tx.invoiceItem.createMany({
    data: drawnUp.flatMap(({ id, items }) => items.map((item) => ({ ...item, invoiceId: id }))),
  });
  return drawnUp.map(({ id, amount }) => ({ id, amount }));
}

/** One invoice, read back as every answer describes it. */
export async function createInvoice(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoice: NewInvoice,
): Promise<InvoiceWithDetail> {
  const [{ id }] = await createInvoices(tx, tenantId, [invoice]);
  return tx.invoice.findFirstOrThrow({ where: { id, tenantId }, include: INVOICE_DETAIL });
}

/** What each line comes to, and the total: neither is ever typed. */
function addUp(lines: readonly NewInvoiceLine[]) {
  if (lines.length === 0) {
    throw new BadRequestException({
      code: 'INVOICE_ITEMS_REQUIRED',
      message: 'Ajoutez au moins une ligne à la facture.',
    });
  }
  const items = lines.map((line) => {
    const unitPrice = new Prisma.Decimal(line.unitPrice).toDecimalPlaces(MILLIMES);
    return {
      id: createId(),
      label: line.label,
      quantity: line.quantity,
      unitPrice,
      amount: unitPrice.mul(line.quantity),
    };
  });
  const amount = items.reduce((sum, item) => sum.add(item.amount), new Prisma.Decimal(0));
  if (amount.gt(HIGHEST_AMOUNT)) {
    throw new BadRequestException({
      code: 'INVOICE_AMOUNT_TOO_HIGH',
      message: "Le total d'une facture ne peut pas atteindre 10 millions de dinars.",
    });
  }
  return { items, amount };
}
