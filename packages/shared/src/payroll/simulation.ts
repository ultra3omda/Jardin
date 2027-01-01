import { EARLIEST_PERIOD } from './legal';

/** What can be added to the salary in a simulation. Their names are codes, as those of the engine. */
export const SIMULATED_PAY_CODES = {
  allowances: 'ALLOWANCES',
  exceptionalPay: 'EXCEPTIONAL_PAY',
  exemptPay: 'EXEMPT_PAY',
} as const;

const YEAR_LENGTH = 'YYYY'.length;

/** From the first month whose rules are known to the end of next year: later ones will change. */
export function simulationMonths(today: string): { first: string; last: string } {
  return { first: EARLIEST_PERIOD, last: `${Number(today.slice(0, YEAR_LENGTH)) + 1}-12` };
}

/** Whether a month written `2027-03` can be simulated on a day written `2027-01-31`. */
export function isMonthToSimulate(period: string, today: string): boolean {
  const { first, last } = simulationMonths(today);
  return period >= first && period <= last;
}
