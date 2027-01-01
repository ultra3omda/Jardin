import { describe, expect, it } from 'vitest';

import { familyDeduction, incomeTaxOn, solidarityOn, taxableIncome } from './annual-tax';
import { legalValuesAt } from './legal';
import type { FamilySituation } from './types';

const { rules } = legalValuesAt({ period: '2027-01', paymentDay: '2027-01-31' });
const rulesOf2026 = legalValuesAt({ period: '2026-12', paymentDay: '2026-12-31' }).rules;

const SINGLE: FamilySituation = {
  isHeadOfFamily: false,
  dependentChildren: 0,
  studentChildren: 0,
  disabledChildren: 0,
};
const HEAD: FamilySituation = { ...SINGLE, isHeadOfFamily: true };

describe('The income tax of a year', () => {
  it.each([
    [0, 0],
    [5_000_000, 0],
    [10_000_000, 750_000],
    [20_000_000, 3_250_000],
    [30_000_000, 6_250_000],
    [40_000_000, 9_550_000],
    [50_000_000, 13_150_000],
    [70_000_000, 20_750_000],
    [80_000_000, 24_750_000],
  ])('on %i millimes is %i', (taxable, tax) => {
    expect(incomeTaxOn(taxable, rules.incomeTaxScale.value)).toBe(tax);
  });

  it('starts just above the first bracket', () => {
    expect(incomeTaxOn(5_000_012, rules.incomeTaxScale.value)).toBe(2);
  });
});

describe('The solidarity contribution of a year', () => {
  it('bears on the whole income, at the rate of the day of the payment', () => {
    expect(solidarityOn(40_000_000, rulesOf2026.solidarity.value)).toBe(200_000);
    expect(solidarityOn(40_000_000, rules.solidarity.value)).toBe(400_000);
  });

  it('is nothing up to the threshold, and whole just above it', () => {
    expect(solidarityOn(5_000_000, rules.solidarity.value)).toBe(0);
    expect(solidarityOn(5_000_012, rules.solidarity.value)).toBe(50_000);
  });
});

describe('The deduction for the family', () => {
  it.each<[string, Partial<FamilySituation>, number]>([
    ['nobody', {}, 300_000],
    ['four children', { dependentChildren: 4 }, 700_000],
    ['a fifth child, who adds nothing', { dependentChildren: 5 }, 700_000],
    ['a student, in place of the ordinary amount', { studentChildren: 1 }, 1_300_000],
    ['students first among the four', { dependentChildren: 3, studentChildren: 2 }, 2_500_000],
    ['five students, four of them counted', { studentChildren: 5 }, 4_300_000],
    ['a disabled child, beyond the four', { dependentChildren: 4, disabledChildren: 1 }, 2_700_000],
  ])('of a head of family with %s', (_, children, expected) => {
    expect(familyDeduction({ ...HEAD, ...children }, rules)).toBe(expected);
  });

  it('is nothing without the quality of head of family', () => {
    const children = { dependentChildren: 2, studentChildren: 1, disabledChildren: 1 };
    expect(familyDeduction({ ...SINGLE, ...children }, rules)).toBe(0);
  });
});

describe('The taxable income of a year', () => {
  it('caps the professional expenses', () => {
    const year = { grossTaxable: 24_000_000, socialContributions: 2_323_200, family: SINGLE };
    expect(taxableIncome(year, rules)).toBe(19_676_800);
  });

  it('takes ten per cent under the cap', () => {
    const year = { grossTaxable: 18_900_000, socialContributions: 1_829_520, family: SINGLE };
    expect(taxableIncome(year, rules)).toBe(15_363_432);
  });

  it('never goes below zero', () => {
    const family = { ...HEAD, disabledChildren: 3 };
    const year = { grossTaxable: 3_000_000, socialContributions: 290_400, family };
    expect(taxableIncome(year, rules)).toBe(0);
    expect(taxableIncome({ ...year, grossTaxable: 0 }, rules)).toBe(0);
  });
});
