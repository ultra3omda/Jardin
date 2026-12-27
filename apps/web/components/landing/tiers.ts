import type { Messages } from 'next-intl';

type TierKey = keyof Messages['landing']['pricing']['tiers'];

export interface Tier {
  key: TierKey;
  /** The largest school that this plan takes. */
  upTo: number;
  /** Prices in dinars without tax, for one student. */
  month: number;
  year: number;
}

/**
 * The plans of the page, in its order. Their names and their prices are in its texts, which the
 * visitor reads; the same figures are here to work out the price of a school, and a test holds
 * the two together.
 */
export const TIERS: readonly [Tier, ...Tier[]] = [
  { key: 'starter', upTo: 50, month: 7, year: 59 },
  { key: 'standard', upTo: 200, month: 6, year: 49 },
  { key: 'pro', upTo: Infinity, month: 5, year: 39 },
];

const MONTHS_IN_A_YEAR = 12;

export interface SchoolPrice {
  tier: Tier;
  month: number;
  year: number;
  /** What a year paid at once costs less than twelve months. */
  saving: number;
}

/** What Klasso costs a school of this many students. */
export function priceFor(students: number): SchoolPrice {
  const tier = TIERS.find(({ upTo }) => students <= upTo) ?? TIERS[0];
  const month = students * tier.month;
  const year = students * tier.year;
  return { tier, month, year, saving: month * MONTHS_IN_A_YEAR - year };
}
