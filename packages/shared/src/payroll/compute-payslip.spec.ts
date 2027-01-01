import { describe, expect, it } from 'vitest';

import { PayslipInputError } from './check-input';
import { computePayslip } from './compute-payslip';
import { legalValuesAt } from './legal';
import type { PayItem, PayslipInput, PayslipResult } from './types';

const INPUT: PayslipInput = {
  period: '2027-01',
  paymentDay: '2027-01-31',
  employer: {
    weeklyHours: 48,
    workAccidentRate: 50,
    owesTrainingTax: true,
    owesHousingFund: true,
  },
  employee: {
    taxRegime: 'SCALE',
    isCnssLiable: true,
    isHeadOfFamily: false,
    dependentChildren: 0,
    studentChildren: 0,
    disabledChildren: 0,
  },
  segments: [{ coveredDays: 31, monthlySalary: 2_000_000 }],
  items: [],
};

const item = (given: Partial<PayItem>): PayItem => ({
  code: 'ITEM',
  kind: 'EARNING',
  amount: 100_000,
  isContributory: true,
  isTaxable: true,
  isExceptional: false,
  ...given,
});
const ADVANCE = item({
  code: 'ADVANCE',
  kind: 'DEDUCTION',
  amount: 150_000,
  isContributory: false,
  isTaxable: false,
});

const payslip = (given: Partial<PayslipInput> = {}): PayslipResult => {
  const input = { ...INPUT, ...given };
  return computePayslip(input, legalValuesAt(input));
};
const employerAmounts = ({ employerLines }: PayslipResult) =>
  Object.fromEntries(employerLines.map(({ code, amount }) => [code, amount]));
const totalOf = ({ lines }: PayslipResult, kind: 'EARNING' | 'DEDUCTION') =>
  lines.filter((line) => line.kind === kind).reduce((sum, { amount }) => sum + amount, 0);

describe('A payslip', () => {
  const full = () =>
    payslip({
      items: [item({ code: 'TRANSPORT' }), item({ code: 'BONUS', isExceptional: true }), ADVANCE],
    });

  it('has for net its gross less its deductions', () => {
    const result = full();
    expect(totalOf(result, 'EARNING')).toBe(result.gross);
    expect(result.gross - totalOf(result, 'DEDUCTION')).toBe(result.net);
    expect(result.lines.map(({ code }) => code)).toEqual([
      'BASE_SALARY',
      'TRANSPORT',
      'BONUS',
      'CNSS_EMPLOYEE',
      'JOB_LOSS_FUND_EMPLOYEE',
      'INCOME_TAX',
      'INCOME_TAX_ON_EXCEPTIONAL',
      'SOLIDARITY',
      'SOLIDARITY_ON_EXCEPTIONAL',
      'ADVANCE',
    ]);
  });

  it('is the same twice, and leaves what it received as it was', () => {
    const input = structuredClone({ ...INPUT, items: [item({}), ADVANCE] });
    const legal = legalValuesAt(input);
    const before = structuredClone({ input, legal });
    expect(computePayslip(input, legal)).toEqual(computePayslip(input, legal));
    expect({ input, legal }).toEqual(before);
  });

  it('holds only safe integers', () => {
    const { gross, contributoryBase, taxableYear, net, lines, employerLines } = full();
    const amounts = [...lines, ...employerLines].flatMap(({ base, amount }) => [base, amount]);
    for (const amount of [gross, contributoryBase, taxableYear, net, ...amounts]) {
      expect(Number.isSafeInteger(amount)).toBe(true);
    }
  });

  it('says under which version of the rules it was made', () => {
    expect(payslip().rulesVersion).toBe(legalValuesAt(INPUT).rulesVersion);
  });

  it('of a month without pay has no line that withholds', () => {
    const result = payslip({ segments: [], items: [] });
    expect(result).toMatchObject({
      gross: 0,
      net: 0,
      taxableYear: 0,
      lines: [],
      employerLines: [],
    });
  });
});

describe('The charges of the employer', () => {
  it('stay out of the net', () => {
    expect(employerAmounts(payslip())).toEqual({
      CNSS_EMPLOYER: 331_400,
      JOB_LOSS_FUND_EMPLOYER: 10_000,
      WORK_ACCIDENT: 10_000,
      TRAINING_TAX: 40_000,
      HOUSING_FUND: 20_000,
    });
    expect(payslip().net).toBe(1_525_903);
  });

  it('name the work accident rate that is missing', () => {
    const result = payslip({ employer: { ...INPUT.employer, workAccidentRate: null } });
    expect(result.missing).toEqual(['workAccidentRate']);
    expect(employerAmounts(result)).not.toHaveProperty('WORK_ACCIDENT');
    expect(payslip().missing).toEqual([]);
  });

  it('leave out the taxes that a school does not owe', () => {
    const employer = { ...INPUT.employer, owesTrainingTax: false, owesHousingFund: false };
    const charges = employerAmounts(payslip({ employer }));
    expect(charges).not.toHaveProperty('TRAINING_TAX');
    expect(charges).not.toHaveProperty('HOUSING_FUND');
  });

  it('have no contribution for somebody outside the CNSS, nor anything missing', () => {
    const result = payslip({
      employer: { ...INPUT.employer, workAccidentRate: null },
      employee: { ...INPUT.employee, isCnssLiable: false },
    });
    expect(result).toMatchObject({ contributoryBase: 0, missing: [] });
    expect(employerAmounts(result)).toEqual({ TRAINING_TAX: 40_000, HOUSING_FUND: 20_000 });
  });
});

describe('The items of a pay', () => {
  it('stay out of the contributions when they are not contributory', () => {
    const result = payslip({ items: [item({ isContributory: false })] });
    expect(result).toMatchObject({ gross: 2_100_000, contributoryBase: 2_000_000 });
    // 19 676,800 for the salary, and the whole 1 200,000 of the year: the expenses are capped.
    expect(result.taxableYear).toBe(20_876_800);
  });

  it('stay out of the tax when they are not taxable', () => {
    const result = payslip({ items: [item({ isTaxable: false })] });
    expect(result).toMatchObject({ gross: 2_100_000, contributoryBase: 2_100_000 });
    // The contributions on the item, 9,680 a month, still come off the income.
    expect(result.taxableYear).toBe(19_560_640);
  });

  it('change nothing but the net when they are an advance', () => {
    const before = payslip();
    const after = payslip({ items: [ADVANCE] });
    expect(after.net).toBe(before.net - 150_000);
    expect({ ...after, net: before.net, lines: [] }).toEqual({ ...before, lines: [] });
    expect(after.lines.slice(0, -1)).toEqual(before.lines);
  });

  it('owe the whole solidarity contribution when a bonus passes the threshold', () => {
    // 540,000 a month is 5 267,462 a year: a head of family alone is under the threshold.
    const employee = { ...INPUT.employee, isHeadOfFamily: true };
    const segments = [{ coveredDays: 31, monthlySalary: 540_000 }];
    const items = [item({ isExceptional: true, amount: 100_000 })];
    const { taxableYear, lines } = payslip({ employee, segments, items });
    expect(taxableYear).toBe(4_967_462);
    expect(lines.find(({ code }) => code === 'SOLIDARITY')).toBeUndefined();
    expect(lines.find(({ code }) => code === 'SOLIDARITY_ON_EXCEPTIONAL')?.amount).toBe(50_488);
  });

  it('are taxed at 15 % of the total, bonuses included, outside the main activity', () => {
    const result = payslip({
      employee: { ...INPUT.employee, taxRegime: 'FLAT_15', isHeadOfFamily: true },
      items: [item({ isExceptional: true }), item({ isTaxable: false })],
    });
    expect(result.lines.filter(({ code }) => code === 'OCCASIONAL_WORK_WITHHOLDING')).toEqual([
      {
        code: 'OCCASIONAL_WORK_WITHHOLDING',
        kind: 'DEDUCTION',
        base: 2_100_000,
        rate: 1500,
        amount: 315_000,
      },
    ]);
  });
});

describe('The warnings', () => {
  const warned = (monthlySalary: number, items: PayItem[] = []) =>
    payslip({ segments: [{ coveredDays: 31, monthlySalary }], items }).warnings;

  it('compare a whole month with the total of somebody paid the minimum wage', () => {
    // 582,400 of wage, 36,112 of transport and 2,080 of attendance.
    expect(warned(620_591)).toEqual(['UNDER_MINIMUM_WAGE']);
    expect(warned(620_592)).toEqual([]);
    expect(warned(600_000, [item({ amount: 20_592, isTaxable: false })])).toEqual([]);
  });

  it('do not count an exceptional bonus, which is not a usual pay', () => {
    const bonus = item({ amount: 500_000, isExceptional: true });
    expect(warned(600_000, [bonus])).toEqual(['UNDER_MINIMUM_WAGE']);
  });

  it('compare an hourly rate with the minimum of the hour', () => {
    const hourly = (hourlyRate: number) =>
      payslip({ segments: [{ hourlyRate, minutes: 600 }] }).warnings;
    expect(hourly(2_799)).toEqual(['UNDER_MINIMUM_WAGE']);
    expect(hourly(2_800)).toEqual([]);
  });

  it('only say of an incomplete month that it is incomplete', () => {
    const segments = [{ coveredDays: 30, monthlySalary: 300_000 }];
    expect(payslip({ segments }).warnings).toEqual(['PARTIAL_MONTH']);
  });

  it('are silent when a raise splits a month that is whole', () => {
    const segments = [
      { coveredDays: 10, monthlySalary: 900_000 },
      { coveredDays: 21, monthlySalary: 1_000_000 },
    ];
    expect(payslip({ segments }).warnings).toEqual([]);
  });
});

describe('A payslip is refused', () => {
  const { employer, employee } = INPUT;

  it.each<[string, Partial<PayslipInput>]>([
    ['an amount with a fraction of a millime', { items: [item({ amount: 0.5 })] }],
    ['a negative amount', { items: [item({ amount: -1 })] }],
    ['a negative salary', { segments: [{ coveredDays: 31, monthlySalary: -1 }] }],
    ['a negative number of minutes', { segments: [{ hourlyRate: 5_000, minutes: -60 }] }],
    ['more days than the month has', { segments: [{ coveredDays: 32, monthlySalary: 1 }] }],
    ['half a child', { employee: { ...employee, dependentChildren: 0.5 } }],
    ['a rate with a decimal', { employer: { ...employer, workAccidentRate: 0.5 } }],
    ['a deduction that would lower the bases', { items: [item({ kind: 'DEDUCTION' })] }],
    ['an item named as a line of the engine', { items: [item({ code: 'INCOME_TAX' })] }],
  ])('for %s', (_, given) => {
    expect(() => payslip(given)).toThrow(PayslipInputError);
  });

  it('with the legal values of another month or another day', () => {
    const legal = legalValuesAt({ period: '2026-12', paymentDay: '2027-01-31' });
    expect(() => computePayslip(INPUT, legal)).toThrow(PayslipInputError);
    const onAnotherDay = legalValuesAt({ period: '2027-01', paymentDay: '2026-12-31' });
    expect(() => computePayslip(INPUT, onAnotherDay)).toThrow(PayslipInputError);
  });
});
