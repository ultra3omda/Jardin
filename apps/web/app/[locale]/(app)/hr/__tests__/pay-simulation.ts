import type { PaySimulation } from '@/lib/api/pay-simulation';

export const SIMULATIONS = '/api/hr/payslip-simulations';

const YEAR = '19676.800';

/** What the API answers for 2 000 dinars, with a line that is newer than the page. */
export function aSimulation({ isKnown = false } = {}): PaySimulation {
  const unknown = { code: 'NEW_LINE', base: '10.000', rate: null, amount: '1.000' };
  return {
    rulesVersion: '2027.1',
    period: '2027-01',
    paymentDay: '2027-01-31',
    lines: [
      { code: 'BASE_SALARY', kind: 'EARNING', base: '2000.000', rate: null, amount: '2000.000' },
      { code: 'CNSS_EMPLOYEE', kind: 'DEDUCTION', base: '2000.000', rate: 918, amount: '183.600' },
      { code: 'INCOME_TAX', kind: 'DEDUCTION', base: YEAR, rate: null, amount: '264.100' },
      {
        code: 'INCOME_TAX_ON_EXCEPTIONAL',
        kind: 'DEDUCTION',
        base: '150.000',
        rate: null,
        amount: '37.500',
      },
      { code: 'SOLIDARITY', kind: 'DEDUCTION', base: YEAR, rate: 50, amount: '8.199' },
      ...(isKnown ? [] : [{ ...unknown, kind: 'DEDUCTION' as const }]),
    ],
    gross: '2000.000',
    deductions: '494.399',
    net: '1505.601',
    employerLines: [{ code: 'CNSS_EMPLOYER', base: '2000.000', rate: 1657, amount: '331.400' }],
    employerCost: '2331.400',
    warnings: ['UNDER_MINIMUM_WAGE'],
    missing: ['workAccidentRate'],
  };
}
