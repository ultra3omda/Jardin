import { MINIMUM_WAGE_DECREE } from './2026-01-01';
import type { LegalFile } from './dated';

const FROM = '2028-01-01';

/** What is already fixed for 1 January 2028. */
export const LAW_OF_2028: LegalFile = {
  // Decree n° 2026-67, which fixes 2026, 2027 and 2028 at once. The month and the hour are kept
  // as published: one is never worked out from the other.
  minimumMonthlyWage: {
    id: 'minimum-wage-month',
    value: { 48: 611_520, 40: 517_571 },
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Décret n° 2026-67 du 30 avril 2026',
    source: MINIMUM_WAGE_DECREE,
    status: 'CONFIRMED',
  },
  // Decree n° 2026-67.
  minimumHourlyWage: {
    id: 'minimum-wage-hour',
    value: { 48: 2_940, 40: 2_986 },
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Décret n° 2026-67 du 30 avril 2026',
    source: MINIMUM_WAGE_DECREE,
    status: 'CONFIRMED',
  },
};
