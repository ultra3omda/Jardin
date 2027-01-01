/**
 * Amounts of a pay, in whole millimes, and rates, in whole ten-thousandths.
 *
 * Nothing here multiplies a number with decimals. A product may pass the safe integers before
 * it is divided: it is made with `BigInt`, called rather than written `0n` because this package
 * is also read by browsers that do not know the notation.
 */

/** A thousandth of a dinar. Always an integer. */
export type Millimes = number;

/** A ten-thousandth: 968 is 9.68 %. Always an integer. */
export type BasisPoints = number;

export interface Share {
  amount: Millimes;
  rate: BasisPoints;
}

const DECIMALS = 3;
const MILLIMES_PER_DINAR = 1000;
const WHOLE = 10_000;

const AMOUNT = /^(\d+)(?:\.(\d{1,3}))?$/;

function safe(amount: number): Millimes {
  if (!Number.isSafeInteger(amount)) throw new RangeError(`Not a whole amount: ${amount}`);
  return amount;
}

function exact(amount: number): bigint {
  if (safe(amount) < 0) throw new RangeError(`Expected a positive amount, got ${amount}`);
  return BigInt(amount);
}

/** To the nearest millime; half a millime goes up. */
function rounded(numerator: bigint, denominator: number): Millimes {
  const divisor = exact(denominator);
  if (denominator === 0) throw new RangeError('Nothing divides by zero');
  const two = BigInt(2);
  return safe(Number((numerator * two + divisor) / (divisor * two)));
}

/** `1450.5` → 1450500. An amount with more than three decimals is refused, not rounded. */
export function toMillimes(text: string): Millimes {
  const match = AMOUNT.exec(text);
  if (!match) throw new RangeError(`Expected an amount such as 1450.500, got "${text}"`);
  const [, dinars, decimals = ''] = match;
  return safe(Number(`${dinars}${decimals.padEnd(DECIMALS, '0')}`));
}

/** 1235499 → `1235.499`. */
export function fromMillimes(amount: Millimes): string {
  const digits = Math.abs(safe(amount));
  const dinars = Math.floor(digits / MILLIMES_PER_DINAR);
  const decimals = String(digits % MILLIMES_PER_DINAR).padStart(DECIMALS, '0');
  return `${amount < 0 ? '-' : ''}${dinars}.${decimals}`;
}

/** So many parts of an amount cut in `parts`: seven days out of the thirty of a month. */
export function partOf(amount: Millimes, count: number, parts: number): Millimes {
  return rounded(exact(amount) * exact(count), parts);
}

export function shareOf(amount: Millimes, rate: BasisPoints): Millimes {
  return partOf(amount, rate, WHOLE);
}

export function dividedBy(amount: Millimes, count: number): Millimes {
  return partOf(amount, 1, count);
}

/** Several shares rounded once, together. */
export function sumOfShares(shares: readonly Share[]): Millimes {
  const sum = shares.reduce(
    (total, { amount, rate }) => total + exact(amount) * exact(rate),
    BigInt(0),
  );
  return rounded(sum, WHOLE);
}

export function repeated(amount: Millimes, times: number): Millimes {
  return partOf(amount, times, 1);
}

export function sumOf(amounts: readonly Millimes[]): Millimes {
  return amounts.reduce((total, amount) => safe(total + safe(amount)), 0);
}
