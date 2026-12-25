import type { Messages } from 'next-intl';

type TierKey = keyof Messages['landing']['pricing']['tiers'];

/** The plans of the page, in its order. Their names and their prices are in its texts. */
export const TIERS: ReadonlyArray<{ key: TierKey; featured: boolean }> = [
  { key: 'starter', featured: false },
  { key: 'standard', featured: true },
  { key: 'pro', featured: false },
];
