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

/** What several of the same thing cost. */
export const timesOf = (count: number, price: number): number =>
  (count * inMillimes(price)) / MILLIMES;

/** As many as the API accepts on a line. */
export const MOST_OF_A_THING = 9999;

/** How many somebody typed, in the digits of any keyboard; null when it is not from 1 to the most. */
export function readCount(typed: string): number | null {
  const count = parseDecimal(typed);
  if (count === null || !Number.isInteger(count)) return null;
  return count >= 1 && count <= MOST_OF_A_THING ? count : null;
}
