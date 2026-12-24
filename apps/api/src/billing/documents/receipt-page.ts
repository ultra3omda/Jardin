import { InvoiceStatus, type Payment, type Prisma } from '@prisma/client';

import { receivedOn } from '../invoice-state';
import type { ReceiptPage } from '../templates/receipt-document';
import type { InvoiceOnPaper } from './billing-documents.service';
import {
  printedDayOf,
  printedMethod,
  printedMoment,
  printedMoney,
  printedPayer,
  type Printing,
} from './printed';

/**
 * The payments in the order in which they were written, which is that of the
 * receipts given: one printed again tomorrow must say the same as today, even if
 * an older transfer was written down in between. Those of the past have no such
 * moment, and come first.
 */
function inOrderOfReceipt(payments: readonly Payment[]): Payment[] {
  const writtenAt = ({ recordedAt }: Payment): number => recordedAt?.getTime() ?? 0;
  return [...payments].sort(
    (a, b) =>
      writtenAt(a) - writtenAt(b) ||
      a.paidAt.getTime() - b.paidAt.getTime() ||
      a.id.localeCompare(b.id),
  );
}

export function toReceiptPage(
  invoice: InvoiceOnPaper,
  payment: Payment,
  printing: Printing,
): ReceiptPage {
  const { currency, number, title } = invoice;
  const payments = inOrderOfReceipt(invoice.payments);
  const upToThisOne = payments.slice(0, payments.findIndex(({ id }) => id === payment.id) + 1);
  const left = invoice.amount.sub(receivedOn(upToThisOne));
  return {
    letterhead: printing.letterhead,
    name: 'Reçu de paiement',
    reference: null,
    stamp: null,
    printedAt: printedMoment(printing),
    amount: printedMoney(payment.amount, currency),
    method: methodInWords(payment),
    paidOn: printedDayOf(payment.paidAt, printing.timeZone),
    invoice: `Facture ${number ? `${number} : ${title}` : title}`,
    payer: printedPayer(invoice, printing),
    outcome: outcomeOf(invoice, left),
  };
}

function methodInWords(payment: Payment): string {
  const { method, reference } = payment;
  if (!reference) return printedMethod(payment);
  return `${printedMethod(payment)}${method === 'cheque' ? ' n° ' : ', référence '}${reference}`;
}

function outcomeOf(
  { status, currency }: InvoiceOnPaper,
  left: Prisma.Decimal,
): ReceiptPage['outcome'] {
  // Payments are cancelled first today; the past holds cancelled invoices that kept theirs.
  if (status === InvoiceStatus.CANCELLED) {
    return { label: 'Cette facture a été annulée depuis.', amount: null };
  }
  if (left.lte(0)) return { label: 'Cette facture est soldée.', amount: null };
  return { label: 'Reste à payer après ce paiement', amount: printedMoney(left, currency) };
}
