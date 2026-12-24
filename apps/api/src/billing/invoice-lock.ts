import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { INVOICE_DETAIL, type InvoiceWithDetail } from './invoice-response';

export const invoiceNotFound = (): NotFoundException =>
  new NotFoundException({
    code: 'INVOICE_NOT_FOUND',
    message: 'Cette facture est introuvable.',
  });

/**
 * An invoice of the school, once nobody else can change it until the end of the
 * transaction. What it holds is read after the wait: a payment that was being
 * recorded meanwhile is in it.
 */
export async function lockInvoice(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<InvoiceWithDetail> {
  await tx.$queryRaw`
    SELECT id FROM "Invoice" WHERE id = ${id} AND "tenantId" = ${tenantId} FOR UPDATE`;
  const invoice = await tx.invoice.findFirst({ where: { id, tenantId }, include: INVOICE_DETAIL });
  if (!invoice) throw invoiceNotFound();
  return invoice;
}
