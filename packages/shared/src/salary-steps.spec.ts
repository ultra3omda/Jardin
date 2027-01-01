import { describe, expect, it } from 'vitest';

import { nextSalary, salaryOn, type DatedSalary } from './salary-steps';

const contract: DatedSalary = {
  baseSalary: '1200.000',
  endDate: null,
  salarySteps: [
    { effectiveOn: '2027-01-01', baseSalary: '1400.000' },
    { effectiveOn: '2026-05-15', baseSalary: '1300.500' },
  ],
};

describe('the salary of a day', () => {
  it.each([
    ['2026-05-14', '1200.000', null],
    ['2026-05-15', '1300.500', '2026-05-15'],
    ['2026-12-31', '1300.500', '2026-05-15'],
    ['2027-01-01', '1400.000', '2027-01-01'],
  ])('on %s is %s', (day, baseSalary, since) => {
    expect(salaryOn(contract, day)).toEqual({ baseSalary, since });
  });

  it('stays the last one before the end, whatever was planned after it', () => {
    const ended = { ...contract, endDate: '2026-12-31T00:00:00.000Z' };

    expect(salaryOn(ended, '2027-03-01').baseSalary).toBe('1300.500');
    expect(nextSalary(ended, '2026-12-01')).toBeNull();
  });

  it('is that of the contract when nothing ever changed', () => {
    expect(salaryOn({ baseSalary: '900' }, '2027-01-01')).toEqual({
      baseSalary: '900',
      since: null,
    });
  });
});

describe('the next change', () => {
  it('is the first one to come, and none once all have taken effect', () => {
    expect(nextSalary(contract, '2026-01-01')?.effectiveOn).toBe('2026-05-15');
    expect(nextSalary(contract, '2026-05-15')?.effectiveOn).toBe('2027-01-01');
    expect(nextSalary(contract, '2027-01-01')).toBeNull();
  });
});
