import { describe, expect, it } from 'vitest';

import { baseSalaryLines, daysInMonth } from './base-salary';

const amountsOf = (period: string, segments: Parameters<typeof baseSalaryLines>[0]) =>
  baseSalaryLines(segments, period).map(({ code, base, amount }) => [code, base, amount]);

describe('The days of a month', () => {
  it.each([
    ['2026-02', 28],
    ['2028-02', 29],
    ['2026-11', 30],
    ['2027-01', 31],
  ])('of %s are %i', (period, days) => {
    expect(daysInMonth(period)).toBe(days);
  });
});

describe('The base salary', () => {
  it('of a whole month is the salary itself', () => {
    expect(amountsOf('2026-12', [{ coveredDays: 31, monthlySalary: 2_000_000 }])).toEqual([
      ['BASE_SALARY', 2_000_000, 2_000_000],
    ]);
  });

  it('of a month begun on the 24th is seven days out of thirty', () => {
    expect(amountsOf('2026-11', [{ coveredDays: 7, monthlySalary: 1_200_000 }])).toEqual([
      ['BASE_SALARY', 1_200_000, 280_000],
    ]);
  });

  it('of a single day of February is rounded to the millime', () => {
    expect(amountsOf('2026-02', [{ coveredDays: 1, monthlySalary: 900_000 }])).toEqual([
      ['BASE_SALARY', 900_000, 32_143],
    ]);
  });

  it('follows a raise in the middle of the month, one line for each salary', () => {
    const raised = [
      { coveredDays: 10, monthlySalary: 900_000 },
      { coveredDays: 20, monthlySalary: 1_200_000 },
    ];
    expect(amountsOf('2026-11', raised)).toEqual([
      ['BASE_SALARY', 900_000, 300_000],
      ['BASE_SALARY', 1_200_000, 800_000],
    ]);
  });

  it('counts the minutes of an hourly pay', () => {
    expect(amountsOf('2026-11', [{ hourlyRate: 25_000, minutes: 18 * 60 }])).toEqual([
      ['HOURLY_PAY', 25_000, 450_000],
    ]);
    expect(amountsOf('2026-11', [{ hourlyRate: 10_000, minutes: 50 }])).toEqual([
      ['HOURLY_PAY', 10_000, 8_333],
    ]);
  });
});
