import type { Invoice } from '@/lib/api/billing';

export interface FamilyTotals {
  paid: number;
  /** Late or not. */
  left: number;
  late: number;
}

const MILLIMES = 1000;

/** To the millime: 0.1 + 0.2 is not 0.3 for a computer. */
export const sumOf = (amounts: number[]): number =>
  amounts.reduce((sum, amount) => sum + Math.round(amount * MILLIMES), 0) / MILLIMES;

/** What the invoices of a family add up to. Of a part-paid one, only the rest is left to pay. */
export function familyTotals(
  invoices: readonly Pick<Invoice, 'paidAmount' | 'balance' | 'isOverdue'>[],
): FamilyTotals {
  return {
    paid: sumOf(invoices.map(({ paidAmount }) => paidAmount)),
    left: sumOf(invoices.map(({ balance }) => balance)),
    late: sumOf(invoices.filter(({ isOverdue }) => isOverdue).map(({ balance }) => balance)),
  };
}
