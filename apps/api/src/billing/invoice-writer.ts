import { BadRequestException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { InvoiceStatus, Prisma } from '@prisma/client';

export interface NewInvoiceLine {
  label: string;
  quantity: number;
  unitPrice: Prisma.Decimal | number;
}

export interface NewInvoice {
  tenantId: string;
  studentId: string | null;
  title: string;
  dueDate: Date;
  lines: NewInvoiceLine[];
  currency?: string;
  notes?: string | null;
  feeTypeId?: string | null;
}

const INVOICE_DETAIL = { items: true, payments: true } satisfies Prisma.InvoiceInclude;

export type InvoiceWithDetail = Prisma.InvoiceGetPayload<{ include: typeof INVOICE_DETAIL }>;

/**
 * Writes an invoice and its lines in the caller's transaction. Every invoice goes
 * through here, whether typed by the direction or made from an instalment, so that
 * its total is always the sum of its lines, to the millime.
 */
export async function createInvoice(
  tx: Prisma.TransactionClient,
  invoice: NewInvoice,
): Promise<InvoiceWithDetail> {
  if (invoice.lines.length === 0) {
    throw new BadRequestException({ code: 'INVOICE_ITEMS_REQUIRED' });
  }
  const items = invoice.lines.map((line) => {
    const unitPrice = new Prisma.Decimal(line.unitPrice);
    return {
      id: createId(),
      label: line.label,
      quantity: line.quantity,
      unitPrice,
      amount: unitPrice.mul(line.quantity),
    };
  });

  return tx.invoice.create({
    data: {
      id: createId(),
      tenantId: invoice.tenantId,
      studentId: invoice.studentId,
      feeTypeId: invoice.feeTypeId ?? null,
      title: invoice.title,
      amount: items.reduce((sum, item) => sum.add(item.amount), new Prisma.Decimal(0)),
      currency: invoice.currency ?? 'TND',
      status: InvoiceStatus.PENDING,
      dueDate: invoice.dueDate,
      notes: invoice.notes ?? null,
      items: { create: items },
    },
    include: INVOICE_DETAIL,
  });
}
