import { parseDecimal } from '@klasso/ui-mobile';

/** A dinar has a thousand millimes. */
const MILLIMES = 1000;

/** Dinars as whole millimes: 0.1 and 0.2 do not make 0.3, 100 and 200 make 300. */
const inMillimes = (amount: number): number => Math.round(amount * MILLIMES);

/** The amount somebody typed; null when it is none, or when it goes below the millime. */
export function readAmount(typed: string): number | null {
  const amount = parseDecimal(typed);
  return amount !== null && inMillimes(amount) / MILLIMES === amount ? amount : null;
}

/** Counted less expected: below zero, money is missing. */
export const gapOf = (expected: number, counted: number): number =>
  (inMillimes(counted) - inMillimes(expected)) / MILLIMES;

export const sumOf = (amounts: number[]): number =>
  amounts.reduce((sum, amount) => sum + inMillimes(amount), 0) / MILLIMES;
