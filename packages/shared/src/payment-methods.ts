/**
 * How money changes hands at a school, in the order in which forms offer it: what
 * families pay on their invoices, and what the school pays on its expenses.
 */
export const PAYMENT_METHODS = ['cash', 'cheque', 'bank_transfer', 'card'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Older records hold others (`stripe`, `konnect`, or whatever was typed): they are shown as written. */
export function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value);
}
