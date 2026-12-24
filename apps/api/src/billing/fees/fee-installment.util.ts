/**
 * G2 — What the instalments of a fee are made of. Dinars are counted in thousandths:
 * everything is worked out in whole millimes, so that no part of an amount is lost.
 */

const MILLIMES = 1000;

export const toMillimes = (amount: number): number => Math.round(amount * MILLIMES);
export const fromMillimes = (millimes: number): number => millimes / MILLIMES;

/** Splits an amount in `count` parts. What does not divide goes to the first one. */
export function splitAmount(total: number, count: number): number[] {
  if (count < 1) throw new Error('count must be >= 1');
  const millimes = toMillimes(total);
  const base = Math.floor(millimes / count);
  const remainder = millimes - base * count;
  return Array.from({ length: count }, (_, index) =>
    fromMillimes(index === 0 ? base + remainder : base),
  );
}

export type AssignmentStatus = 'DUE' | 'PARTIAL' | 'PAID' | 'CANCELLED';

/** Where a fee stands. Nothing is due for a scholarship: it is settled from the start. */
export function deriveAssignmentStatus(totalDue: number, totalPaid: number): AssignmentStatus {
  if (totalDue <= 0) return 'PAID';
  if (totalPaid <= 0) return 'DUE';
  if (totalPaid >= totalDue) return 'PAID';
  return 'PARTIAL';
}
