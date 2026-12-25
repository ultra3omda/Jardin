import { Prisma } from '@prisma/client';

const MILLIMES = 3;

const sum = (amounts: readonly Prisma.Decimal[]): Prisma.Decimal =>
  amounts.reduce((total, amount) => total.add(amount), new Prisma.Decimal(0));

/**
 * Shares an amount between instalments, each in proportion of what it was, or evenly
 * when they were all worth nothing. The shares add up to the amount, to the
 * millime: what does not divide goes to the first.
 */
export function respread(
  amount: Prisma.Decimal,
  former: readonly Prisma.Decimal[],
): Prisma.Decimal[] {
  const whole = sum(former);
  const weights = whole.isZero() ? former.map(() => new Prisma.Decimal(1)) : former;
  const shares = weights.map((weight) =>
    amount.mul(weight).div(sum(weights)).toDecimalPlaces(MILLIMES, Prisma.Decimal.ROUND_DOWN),
  );
  const remainder = amount.sub(sum(shares));
  return shares.map((share, index) => (index === 0 ? share.add(remainder) : share));
}
