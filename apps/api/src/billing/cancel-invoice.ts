import { namedRefusal } from '@ecole-saas/shared';
import { ConflictException } from '@nestjs/common';
import { InvoiceStatus, type Prisma } from '@prisma/client';

import type { AuditEvent } from '../common/audit/audit-trail.service';
import { syncInstallmentsWithInvoice } from './fees/installment-ledger';
import { tellInvoiceCancelled } from './invoice-notices';
import type { InvoiceWithDetail } from './invoice-response';
import { factsOf } from './invoice-traces';

/**
 * Cancels an invoice that was locked and on which nothing was received, frees its instalments
 * and tells the parents.
 *
 * @returns what the journal has to keep of it; null when it was cancelled already.
 */
export async function cancelInvoice(
  tx: Prisma.TransactionClient,
  invoice: InvoiceWithDetail,
): Promise<AuditEvent | null> {
  const { id, tenantId, status } = invoice;
  if (status === InvoiceStatus.CANCELLED) return null;
  if (invoice.payments.length > 0) throw hasPayments(invoice);
  await syncInstallmentsWithInvoice(tx, { tenantId, invoiceId: id, state: 'CANCELLED' });
  await tx.invoice.update({
    where: { id },
    data: { status: InvoiceStatus.CANCELLED, paidAt: null },
  });
  await tellInvoiceCancelled(tx, invoice);
  return {
    action: 'invoice.cancelled',
    resource: 'invoice',
    metadata: { ...factsOf(invoice), statusBefore: status },
  };
}

/** Says which one: whoever takes a fee back asked for several at once. */
function hasPayments({ number, title }: InvoiceWithDetail): ConflictException {
  const invoiceNumber = number ?? title;
  return new ConflictException({
    code: 'INVOICE_HAS_PAYMENTS',
    message: namedRefusal('fr', 'INVOICE_HAS_PAYMENTS', { invoiceNumber }),
    invoiceNumber,
  });
}
