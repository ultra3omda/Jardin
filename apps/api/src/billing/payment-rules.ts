import { formatMoney, isoDateIn, localDateTimeToIso } from '@ecole-saas/shared';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { InvoiceStatus } from '@prisma/client';

import type { RecordPaymentDto } from './dto/payment.dto';
import type { InvoiceWithDetail } from './invoice-response';
import { invoiceStateOf } from './invoice-state';

/** Two presses of a button, or a request sent again by a phone that lost the network. */
const DOUBLE_CLICK_MS = 10_000;

/** What identifies the payment outside the school. A cheque cannot do without its number. */
export function referenceOf({ method, reference }: RecordPaymentDto): string | null {
  const written = reference?.trim() || null;
  if (method === 'cheque' && !written) {
    throw new BadRequestException({
      code: 'CHEQUE_REFERENCE_REQUIRED',
      message: 'Indiquez le numéro du chèque.',
    });
  }
  return written;
}

/** Today's money is received now. The hour of another day is not known: noon keeps the day right. */
export function paymentTime(timeZone: string, paidOn?: string): Date {
  const today = isoDateIn(timeZone);
  if (!paidOn || paidOn === today) return new Date();
  if (paidOn > today) {
    throw new BadRequestException({
      code: 'PAYMENT_DATE_IN_FUTURE',
      message: 'La date du paiement ne peut pas être dans le futur.',
    });
  }
  return new Date(localDateTimeToIso(`${paidOn}T12:00`, timeZone));
}

export function assertNotCancelled({ status }: Pick<InvoiceWithDetail, 'status'>): void {
  if (status !== InvoiceStatus.CANCELLED) return;
  throw new ConflictException({
    code: 'INVOICE_CANCELLED',
    message: 'Cette facture est annulée : elle ne peut plus changer.',
  });
}

/** Refuses money that the invoice, read under its lock, cannot take. */
export function assertCanReceive(
  invoice: InvoiceWithDetail,
  { amount, method }: RecordPaymentDto,
  today: string,
): void {
  assertNotCancelled(invoice);
  const { status, balance } = invoiceStateOf(invoice, today);
  // Before the balance: the second of two clicks has to hear that the first one worked.
  const lastMoment = Date.now() - DOUBLE_CLICK_MS;
  const isDoubleClick = invoice.payments.some(
    (payment) =>
      payment.method === method &&
      payment.amount.equals(amount) &&
      payment.recordedAt !== null &&
      payment.recordedAt.getTime() > lastMoment,
  );
  if (isDoubleClick) {
    throw new ConflictException({
      code: 'DUPLICATE_PAYMENT',
      message:
        "Ce paiement vient d'être enregistré. Pour en ajouter un autre du même montant, attendez quelques secondes.",
    });
  }
  if (status === InvoiceStatus.PAID) {
    throw new ConflictException({
      code: 'INVOICE_ALREADY_PAID',
      message: 'Cette facture est déjà réglée.',
    });
  }
  if (balance.lt(amount)) {
    throw new BadRequestException({
      code: 'PAYMENT_EXCEEDS_BALANCE',
      message: `Il reste ${formatMoney(balance.toNumber(), invoice.currency)} à payer sur cette facture.`,
      balance: balance.toNumber(),
    });
  }
}
