import { describe, expect, it } from 'vitest';

import { computePayslip } from './compute-payslip';
import { legalValuesAt, NoLegalValueError } from './legal';
import type { PayItem, PayslipInput, PayslipResult } from './types';

/**
 * The worked examples of the plan of the payroll, to the millime. The first and the third were
 * published, by two calculators and by the press; the others apply the same rules.
 */

const SINGLE: PayslipInput['employee'] = {
  taxRegime: 'SCALE',
  isCnssLiable: true,
  isHeadOfFamily: false,
  dependentChildren: 0,
  studentChildren: 0,
  disabledChildren: 0,
};
const HEAD_OF_FOUR = { ...SINGLE, isHeadOfFamily: true, dependentChildren: 4 };

const JANUARY_2027 = { period: '2027-01', paymentDay: '2027-01-31' };
const DECEMBER_2026 = { period: '2026-12', paymentDay: '2026-12-31' };

interface Pay extends Partial<PayslipInput> {
  monthlySalary?: number;
  weeklyHours?: 40 | 48;
}

function payslip({ monthlySalary = 0, weeklyHours = 48, ...given }: Pay): PayslipResult {
  const input: PayslipInput = {
    ...JANUARY_2027,
    employer: {
      weeklyHours,
      workAccidentRate: null,
      owesTrainingTax: false,
      owesHousingFund: false,
    },
    employee: SINGLE,
    segments: [{ coveredDays: 31, monthlySalary }],
    items: [],
    ...given,
  };
  return computePayslip(input, legalValuesAt(input));
}

function amountOf({ lines }: PayslipResult, ...codes: string[]): number {
  return lines
    .filter(({ code }) => codes.includes(code))
    .reduce((sum, { amount }) => sum + amount, 0);
}

const figuresOf = (result: PayslipResult) => ({
  cnss: amountOf(result, 'CNSS_EMPLOYEE', 'JOB_LOSS_FUND_EMPLOYEE'),
  taxableYear: result.taxableYear,
  incomeTax: amountOf(result, 'INCOME_TAX'),
  solidarity: amountOf(result, 'SOLIDARITY'),
  net: result.net,
});

describe('The worked examples', () => {
  it('1: 2 000,000 paid in December 2026 to a single person', () => {
    expect(figuresOf(payslip({ ...DECEMBER_2026, monthlySalary: 2_000_000 }))).toEqual({
      cnss: 193_600,
      taxableYear: 19_676_800,
      incomeTax: 264_100,
      solidarity: 8_199,
      net: 1_534_101,
    });
  });

  it('2: the same month, paid on 5 January 2027', () => {
    const paidLate = { period: '2026-12', paymentDay: '2027-01-05', monthlySalary: 2_000_000 };
    expect(figuresOf(payslip(paidLate))).toMatchObject({ solidarity: 16_397, net: 1_525_903 });
  });

  it('3: 1 575,000 paid in January 2027, as the press published it', () => {
    expect(figuresOf(payslip({ monthlySalary: 1_575_000 }))).toEqual({
      cnss: 152_460,
      taxableYear: 15_363_432,
      incomeTax: 174_238,
      solidarity: 12_803,
      net: 1_235_499,
    });
  });

  it('6: the minimum wage of 48 hours owes a little tax', () => {
    const result = payslip({ monthlySalary: 582_400 });
    expect(figuresOf(result)).toEqual({
      cnss: 56_376,
      taxableYear: 5_681_059,
      incomeTax: 8_513,
      solidarity: 4_734,
      net: 512_777,
    });
    expect(result.warnings).toEqual(['UNDER_MINIMUM_WAGE']);
  });

  it('7: the same, head of a family of four children, owes none', () => {
    const result = payslip({ monthlySalary: 582_400, employee: HEAD_OF_FOUR });
    expect(figuresOf(result)).toEqual({
      cnss: 56_376,
      taxableYear: 4_981_059,
      incomeTax: 0,
      solidarity: 0,
      net: 526_024,
    });
    expect(result.warnings).toEqual(['UNDER_MINIMUM_WAGE']);
  });

  it('8: the minimum wage of 40 hours owes none', () => {
    const result = payslip({ monthlySalary: 493_304, weeklyHours: 40 });
    expect(figuresOf(result)).toEqual({
      cnss: 47_752,
      taxableYear: 4_811_962,
      incomeTax: 0,
      solidarity: 0,
      net: 445_552,
    });
    expect(result.warnings).toEqual(['UNDER_MINIMUM_WAGE']);
  });

  it('9: the second example, for the head of a family of four children', () => {
    const family = { paymentDay: '2027-01-05', period: '2026-12', employee: HEAD_OF_FOUR };
    expect(figuresOf(payslip({ ...family, monthlySalary: 2_000_000 }))).toEqual({
      cnss: 193_600,
      taxableYear: 18_976_800,
      incomeTax: 249_517,
      solidarity: 15_814,
      net: 1_541_069,
    });
  });
});

describe('The worked examples of a bonus, an hourly pay and the dates', () => {
  it('10: a thirteenth month is taxed on the difference that it makes', () => {
    const bonus: PayItem = {
      code: 'THIRTEENTH_MONTH',
      kind: 'EARNING',
      amount: 2_000_000,
      isContributory: true,
      isTaxable: true,
      isExceptional: true,
    };
    const alone = payslip({ ...DECEMBER_2026, monthlySalary: 2_000_000 });
    const both = payslip({ ...DECEMBER_2026, monthlySalary: 2_000_000, items: [bonus] });

    expect(figuresOf(both)).toMatchObject({
      cnss: 2 * 193_600,
      taxableYear: 19_676_800,
      incomeTax: 264_100,
      solidarity: 8_199,
    });
    expect(amountOf(both, 'INCOME_TAX_ON_EXCEPTIONAL')).toBe(525_760);
    expect(amountOf(both, 'SOLIDARITY_ON_EXCEPTIONAL')).toBe(9_032);
    expect(both.net - alone.net).toBe(1_271_608);
  });

  it.each([
    [false, 0, 382_500],
    [true, 43_560, 338_940],
  ])('11: eighteen hours at 25,000, CNSS due: %s', (isCnssLiable, cnss, net) => {
    const result = payslip({
      employee: { ...SINGLE, taxRegime: 'FLAT_15', isCnssLiable },
      segments: [{ hourlyRate: 25_000, minutes: 18 * 60 }],
    });
    expect(result.gross).toBe(450_000);
    expect(amountOf(result, 'OCCASIONAL_WORK_WITHHOLDING')).toBe(67_500);
    expect(figuresOf(result)).toEqual({
      cnss,
      taxableYear: null,
      incomeTax: 0,
      solidarity: 0,
      net,
    });
  });

  it('12: no month before January 2026', () => {
    const beforeTheRules = {
      period: '2025-12',
      paymentDay: '2025-12-31',
      monthlySalary: 2_000_000,
    };
    expect(() => payslip(beforeTheRules)).toThrow(NoLegalValueError);
  });

  it('13: a contract begun on 24 November pays seven days out of thirty', () => {
    const result = payslip({
      period: '2026-11',
      paymentDay: '2026-11-30',
      segments: [{ coveredDays: 7, monthlySalary: 1_200_000 }],
    });
    expect(amountOf(result, 'BASE_SALARY')).toBe(280_000);
    expect(result.warnings).toEqual(['PARTIAL_MONTH']);
  });

  it.each([
    [48, ['UNDER_MINIMUM_WAGE']],
    [40, []],
  ] as const)(
    '14: 540,000 in all, bonuses included, for %i hours a week',
    (weeklyHours, warned) => {
      const bonus: PayItem = {
        code: 'ATTENDANCE',
        kind: 'EARNING',
        amount: 40_000,
        isContributory: true,
        isTaxable: true,
        isExceptional: false,
      };
      const result = payslip({ monthlySalary: 500_000, weeklyHours, items: [bonus] });
      expect(result.gross).toBe(540_000);
      expect(result.warnings).toEqual(warned);
    },
  );
});
