import type { LegalFile } from './dated';

const FROM = '2026-01-01';

export const MINIMUM_WAGE_DECREE =
  'https://www.juridoc.tn/fr/document/decret-n--2026-67-du-30-avril-2026-fixant-le-salaire-minimum-interprofessionnel-garanti-dans-les-secteurs-non-agricoles-regis-par-le-code-du-travail/129401';

/** What changes on 1 January 2026. */
export const LAW_OF_2026: LegalFile = {
  // Finance law for 2026, art. 87: the half point holds for what is paid until 31 December 2026.
  solidarity: {
    id: 'solidarity-contribution',
    value: { rate: 50, exemptUpTo: 5_000_000 },
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: 'Loi n° 2017-66, art. 53 ; loi n° 2025-17 (loi de finances 2026), art. 87',
    source: 'https://jibaya.tn/docs/note-commune-n01-2026/',
    status: 'CONFIRMED',
  },
  // Decree n° 2026-67, which fixes 2026, 2027 and 2028 at once. The month and the hour are kept
  // as published: one is never worked out from the other.
  minimumMonthlyWage: {
    id: 'minimum-wage-month',
    value: { 48: 554_736, 40: 470_251 },
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Décret n° 2026-67 du 30 avril 2026',
    source: MINIMUM_WAGE_DECREE,
    status: 'CONFIRMED',
  },
  // Decree n° 2026-67.
  minimumHourlyWage: {
    id: 'minimum-wage-hour',
    value: { 48: 2_667, 40: 2_713 },
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Décret n° 2026-67 du 30 avril 2026',
    source: MINIMUM_WAGE_DECREE,
    status: 'CONFIRMED',
  },
};
