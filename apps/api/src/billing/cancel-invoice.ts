import { namedRefusal } from '@ecole-saas/shared';
import { ConflictException } from '@nestjs/common';
import { InvoiceStatus, type Prisma } from '@prisma/client';

import type { AuditEvent } from '../common/audit/audit-trail.service';
import { syncInstallmentsWithInvoice } from './fees/installment-ledger';
import { tellInvoicesCancelled } from './invoice-notices';
import type { InvoiceWithDetail } from './invoice-response';
import { factsOf } from './invoice-traces';

/**
 * Cancels an invoice that was locked and on which nothing was received, frees its instalments
 * and tells the parents: that these fees are still due too, since none of them goes with it.
 *
 * @returns what the journal has to keep of it; null when it was cancelled already.
 */
export async function cancelInvoice(
  tx: Prisma.TransactionClient,
  invoice: InvoiceWithDetail,
): Promise<AuditEvent | null> {
  const { id: invoiceId, tenantId } = invoice;
  const fees = await tx.feeInstallment.count({ where: { tenantId, invoiceId } });
  const [cancelled = null] = await cancelInvoices(tx, [invoice], { isFeeDue: fees > 0 });
  return cancelled;
}

/**
 * The same for several invoices of one pupil, which the parents hear of once. `isFeeDue`: they
 * hold a fee that will be invoiced again.
 *
 * @returns what the journal has to keep of each; nothing for one that was cancelled already.
 */
export async function cancelInvoices(
  tx: Prisma.TransactionClient,
  invoices: readonly InvoiceWithDetail[],
  { isFeeDue }: { isFeeDue: boolean },
): Promise<AuditEvent[]> {
  const standing = invoices.filter(({ status }) => status !== InvoiceStatus.CANCELLED);
  const withPayments = standing.find(({ payments }) => payments.length > 0);
  if (withPayments) throw hasPayments(withPayments);
  for (const { id, tenantId } of standing) {
    await syncInstallmentsWithInvoice(tx, { tenantId, invoiceId: id, state: 'CANCELLED' });
    await tx.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.CANCELLED, paidAt: null },
    });
  }
  await tellInvoicesCancelled(tx, standing, { isFeeDue });
  return standing.map((invoice) => ({
    action: 'invoice.cancelled',
    resource: 'invoice',
    metadata: { ...factsOf(invoice), statusBefore: invoice.status },
  }));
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
