import type { DatedRules } from './legal';
import { shareOf } from './millimes';
import type { BasisPoints, Millimes } from './millimes';
import { PAYSLIP_LINE_CODES } from './types';
import type { ComputedLine } from './types';

export interface ContributionRate {
  code: string;
  rate: BasisPoints;
}

/** One line for each rate, rounded on its own. Nothing is a line of zero. */
export function contributionsOn(
  base: Millimes,
  rates: readonly ContributionRate[],
): ComputedLine[] {
  return rates
    .map(({ code, rate }) => ({ code, base, rate, amount: shareOf(base, rate) }))
    .filter(({ amount }) => amount > 0);
}

export function employeeRates(rules: DatedRules): ContributionRate[] {
  return [
    { code: PAYSLIP_LINE_CODES.cnssEmployee, rate: rules.cnssEmployee.value },
    { code: PAYSLIP_LINE_CODES.jobLossFundEmployee, rate: rules.jobLossFundEmployee.value },
  ];
}

/** Without the rate of its work accidents, a school has no such line. */
export function employerRates(
  rules: DatedRules,
  workAccidentRate: BasisPoints | null,
): ContributionRate[] {
  return [
    { code: PAYSLIP_LINE_CODES.cnssEmployer, rate: rules.cnssEmployer.value },
    { code: PAYSLIP_LINE_CODES.jobLossFundEmployer, rate: rules.jobLossFundEmployer.value },
    ...(workAccidentRate === null
      ? []
      : [{ code: PAYSLIP_LINE_CODES.workAccident, rate: workAccidentRate }]),
  ];
}
