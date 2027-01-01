import { MINIMUM_WAGE_DECREE } from './2026-01-01';
import type { LegalFile } from './dated';

const FROM = '2027-01-01';

/** What changes on 1 January 2027. */
export const LAW_OF_2027: LegalFile = {
  // Finance law for 2018, art. 53: the full point is back, because art. 87 of the finance law for
  // 2026 was not extended. No note of the tax administration for 2027 had been found.
  solidarity: {
    id: 'solidarity-contribution',
    value: { rate: 100, exemptUpTo: 5_000_000 },
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: 'Loi n° 2017-66, art. 53 ; fin de la réduction de la loi n° 2025-17, art. 87',
    source:
      'https://www.tustex.com/economie-actualites-economiques/retour-de-la-css-au-taux-de-droit-commun-a-partir-du-1er-janvier-2027',
    status: 'CONFIRMED',
  },
  // Decree n° 2026-67, which fixes 2026, 2027 and 2028 at once. The month and the hour are kept
  // as published: one is never worked out from the other.
  minimumMonthlyWage: {
    id: 'minimum-wage-month',
    value: { 48: 582_400, 40: 493_304 },
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Décret n° 2026-67 du 30 avril 2026',
    source: MINIMUM_WAGE_DECREE,
    status: 'CONFIRMED',
  },
  // Decree n° 2026-67.
  minimumHourlyWage: {
    id: 'minimum-wage-hour',
    value: { 48: 2_800, 40: 2_846 },
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Décret n° 2026-67 du 30 avril 2026',
    source: MINIMUM_WAGE_DECREE,
    status: 'CONFIRMED',
  },
};
