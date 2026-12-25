import { beyond } from '../../common/group-by';
import { legacyPaymentMethod, paymentPrint, type PaymentRef, readPaymentRef } from './payment-key';
import type { PaymentRow } from './payment-rows';
import type { KnownPayment } from './school-snapshot';

/** An imported invoice, and what tells which payment it is. The first import gave no rank. */
export type StoredPayment = { payment: KnownPayment } & Omit<PaymentRef, 'rank'> & {
    rank: number | null;
  };

export function identify(payment: KnownPayment): StoredPayment {
  const ref = readPaymentRef(payment.ref);
  if (ref) return { payment, ...ref };
  const method = legacyPaymentMethod(payment.ref) ?? 'cash';
  const { pupilId, title: label, millimes } = payment;
  const day = payment.paidOn ?? payment.dueOn;
  const print = paymentPrint({ method, pupilId: pupilId ?? '', label, day, millimes });
  return { payment, method, print, rank: null };
}

/** The print a line of the export has when it is a payment for this pupil. */
export function printOf(
  { method, fee, month, day, millimes }: PaymentRow,
  pupilId: string,
): string {
  return paymentPrint({ method, pupilId, label: `${fee} ${month}`, day, millimes });
}

/** The cancelled ones last: a double the school cancelled is not the payment that was made. */
export function inOrder(stored: readonly StoredPayment[]): StoredPayment[] {
  const weight = ({ payment, rank }: StoredPayment) =>
    (payment.status === 'CANCELLED' ? 2 : 0) + (rank === null ? 1 : 0);
  return [...stored].sort((a, b) => weight(a) - weight(b));
}

/** What Klasso has and none of these prints accounts for. */
export function leftOver(
  stored: readonly StoredPayment[],
  prints: readonly (string | null)[],
): StoredPayment[] {
  return beyond(inOrder(stored), ({ print }) => print, prints);
}
