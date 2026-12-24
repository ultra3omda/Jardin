import { isoDateIn } from '@ecole-saas/shared';
import { InvoiceStatus } from '@prisma/client';

import { fromDateColumn } from '../../attendance/classroom/calendar-day';
import { type InvoiceState, invoiceStateOf } from '../invoice-state';
import type { InvoicePage } from '../templates/invoice-document';
import type { InvoiceOnPaper } from './billing-documents.service';
import {
  printedDay,
  printedDayOf,
  printedMethod,
  printedMoment,
  printedMoney,
  printedPayer,
  type Printing,
} from './printed';

const STATES: Record<InvoiceState['status'], string> = {
  PENDING: 'À payer',
  PARTIAL: 'Payée en partie',
  PAID: 'Payée',
  CANCELLED: 'Annulée',
};

const LATE = 'En retard';
const NOT_WRITTEN = '—';

function stateInWords({ status, isOverdue }: InvoiceState): string {
  if (!isOverdue) return STATES[status];
  return status === InvoiceStatus.PARTIAL ? `${STATES[status]}, ${LATE.toLowerCase()}` : LATE;
}

/** What is printed of an invoice: the family reads there what it owes today, not when it was made. */
export function toInvoicePage(invoice: InvoiceOnPaper, printing: Printing): InvoicePage {
  const { letterhead, timeZone, now } = printing;
  const state = invoiceStateOf(invoice, isoDateIn(timeZone, now));
  const isCancelled = state.status === InvoiceStatus.CANCELLED;
  const money = (amount: InvoiceOnPaper['amount']) => printedMoney(amount, invoice.currency);

  return {
    letterhead,
    name: 'Facture',
    reference: invoice.number && `N° ${invoice.number}`,
    stamp: isCancelled ? 'ANNULÉE' : null,
    printedAt: printedMoment(printing),
    title: invoice.title,
    details: [
      stateInWords(state),
      `Émise le ${printedDayOf(invoice.createdAt, timeZone)}`,
      `Échéance le ${printedDay(fromDateColumn(invoice.dueDate))}`,
    ],
    payer: printedPayer(invoice),
    lines: invoice.items.map(({ label, quantity, unitPrice, amount }) => ({
      label,
      quantity: String(quantity),
      unitPrice: money(unitPrice),
      amount: money(amount),
    })),
    payments: invoice.payments.map((payment) => ({
      paidOn: printedDayOf(payment.paidAt, timeZone),
      method: printedMethod(payment),
      reference: payment.reference ?? NOT_WRITTEN,
      amount: money(payment.amount),
    })),
    totals: [
      { label: 'Total', amount: money(invoice.amount) },
      ...(state.paidAmount.gt(0) ? [{ label: 'Déjà payé', amount: money(state.paidAmount) }] : []),
    ],
    outcome: outcomeOf(invoice, state, printing),
    notes: invoice.notes,
  };
}

function outcomeOf(
  { paidAt, currency }: InvoiceOnPaper,
  { status, balance }: InvoiceState,
  { timeZone }: Printing,
): InvoicePage['outcome'] {
  if (status === InvoiceStatus.CANCELLED) {
    return { label: "Facture annulée : aucun montant n'est dû", amount: null };
  }
  if (status === InvoiceStatus.PAID) {
    const settled = paidAt ? `Payée le ${printedDayOf(paidAt, timeZone)}` : 'Payée';
    return { label: settled, amount: null };
  }
  return { label: 'Reste à payer', amount: printedMoney(balance, currency) };
}
