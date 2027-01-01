import { describe, expect, it } from 'vitest';

import { contributionsOn, employeeRates, employerRates } from './contributions';
import { legalValuesAt } from './legal';

const { rules } = legalValuesAt({ period: '2027-01', paymentDay: '2027-01-31' });

describe('The social contributions', () => {
  it('of the employee are two lines, each rounded', () => {
    expect(contributionsOn(2_000_000, employeeRates(rules))).toEqual([
      { code: 'CNSS_EMPLOYEE', base: 2_000_000, rate: 918, amount: 183_600 },
      { code: 'JOB_LOSS_FUND_EMPLOYEE', base: 2_000_000, rate: 50, amount: 10_000 },
    ]);
    expect(contributionsOn(582_400, employeeRates(rules)).map(({ amount }) => amount)).toEqual([
      53_464, 2_912,
    ]);
  });

  it('of the employer come without work accidents while their rate is unknown', () => {
    expect(contributionsOn(2_000_000, employerRates(rules, null))).toEqual([
      { code: 'CNSS_EMPLOYER', base: 2_000_000, rate: 1657, amount: 331_400 },
      { code: 'JOB_LOSS_FUND_EMPLOYER', base: 2_000_000, rate: 50, amount: 10_000 },
    ]);
  });

  it('of the employer take the rate that the CNSS notified', () => {
    expect(contributionsOn(2_000_000, employerRates(rules, 50)).at(-1)).toEqual({
      code: 'WORK_ACCIDENT',
      base: 2_000_000,
      rate: 50,
      amount: 10_000,
    });
  });

  it('on nothing are no line', () => {
    expect(contributionsOn(0, employeeRates(rules))).toEqual([]);
  });
});
