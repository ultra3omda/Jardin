import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  ALL_LEGAL_VALUES,
  EARLIEST_PERIOD,
  legalValuesAt,
  NoLegalValueError,
  RULES_VERSION,
} from './index';

const SCALE_2025 = [
  { above: 0, rate: 0 },
  { above: 5_000_000, rate: 1500 },
  { above: 10_000_000, rate: 2500 },
  { above: 20_000_000, rate: 3000 },
  { above: 30_000_000, rate: 3300 },
  { above: 40_000_000, rate: 3600 },
  { above: 50_000_000, rate: 3800 },
  { above: 70_000_000, rate: 4000 },
];

/**
 * What each version of the rules says, copied by hand from the survey of the law. A value that
 * changes takes a new version: its line is added here, and a line already published stays.
 */
const VALUES_OF_VERSION: Record<string, Record<string, unknown>> = {
  '2027.1': {
    'income-tax-scale@2025-01-01': SCALE_2025,
    'professional-expenses@2025-01-01': { rate: 1000, yearlyMaximum: 2_000_000 },
    'head-of-family-deduction@2025-01-01': 300_000,
    'child-deduction@2025-01-01': { amount: 100_000, maximumChildren: 4 },
    'student-child-deduction@2025-01-01': 1_000_000,
    'disabled-child-deduction@2025-01-01': 2_000_000,
    'pays-per-year@2025-01-01': 12,
    'occasional-work-withholding@2025-01-01': 1500,
    'solidarity-contribution@2025-01-01': { rate: 50, exemptUpTo: 5_000_000 },
    'solidarity-contribution@2026-01-01': { rate: 50, exemptUpTo: 5_000_000 },
    'solidarity-contribution@2027-01-01': { rate: 100, exemptUpTo: 5_000_000 },
    'cnss-employee@2025-01-01': 918,
    'cnss-employer@2025-01-01': 1657,
    'job-loss-fund-employee@2025-01-01': 50,
    'job-loss-fund-employer@2025-01-01': 50,
    'training-tax@2025-01-01': 200,
    'housing-fund@2025-01-01': 100,
    'monthly-hours@2025-01-01': { 48: 20800, 40: 17333 },
    'minimum-wage-transport@2025-01-01': 36_112,
    'minimum-wage-attendance@2025-01-01': 2_080,
    'minimum-wage-month@2026-01-01': { 48: 554_736, 40: 470_251 },
    'minimum-wage-hour@2026-01-01': { 48: 2_667, 40: 2_713 },
    'minimum-wage-month@2027-01-01': { 48: 582_400, 40: 493_304 },
    'minimum-wage-hour@2027-01-01': { 48: 2_800, 40: 2_846 },
    'minimum-wage-month@2028-01-01': { 48: 611_520, 40: 517_571 },
    'minimum-wage-hour@2028-01-01': { 48: 2_940, 40: 2_986 },
  },
};

/** The points that the accountant settles first. */
const TO_CONFIRM = [
  'income-tax-scale',
  'student-child-deduction',
  'disabled-child-deduction',
  'pays-per-year',
  'training-tax',
  'housing-fund',
  'minimum-wage-transport',
  'minimum-wage-attendance',
];

/** Read in the month of the pay; every other value is read on the day of the payment. */
const BY_PERIOD = [
  'cnss-employee',
  'cnss-employer',
  'job-loss-fund-employee',
  'job-loss-fund-employer',
  'monthly-hours',
  'minimum-wage-month',
  'minimum-wage-hour',
  'minimum-wage-transport',
  'minimum-wage-attendance',
];

describe('The legal values', () => {
  it('are those published under the version of the rules', () => {
    const written = ALL_LEGAL_VALUES.map(({ id, from, value }) => [`${id}@${from}`, value]);
    expect(new Set(written.map(([key]) => key)).size).toBe(written.length);
    expect(Object.fromEntries(written)).toEqual(VALUES_OF_VERSION[RULES_VERSION]);
  });

  it.each(ALL_LEGAL_VALUES.map((value) => [`${value.id}@${value.from}`, value] as const))(
    '%s carries its text, its source and its status',
    (_, { id, basis, source, status, criterion }) => {
      expect(basis.trim()).not.toBe('');
      expect(source).toMatch(/^https?:\/\/\S+$/);
      expect(status).toBe(TO_CONFIRM.includes(id) ? 'TO_CONFIRM' : 'CONFIRMED');
      expect(criterion).toBe(BY_PERIOD.includes(id) ? 'PERIOD' : 'PAYMENT_DAY');
    },
  );
});

describe('The table that the accountant signs', () => {
  const table = readFileSync(
    resolve(__dirname, '../../../../../docs/payroll/table-a-valider.md'),
    'utf8',
  );
  const rows = table
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) => line.split('|').map((cell) => cell.trim()));
  const WORDS = { CONFIRMED: 'recoupé', TO_CONFIRM: '**à trancher**' } as const;

  /** `5 000,000` is 5000000 millimes, and `9,18 %` is 918 ten-thousandths. */
  const numbersOf = (cell: string) =>
    (cell.match(/\d[\d ]*(?:,\d+)?/g) ?? []).map((text) => Number(text.replace(/\D/g, '')));
  const leavesOf = (value: unknown): number[] =>
    typeof value === 'object' && value !== null
      ? Object.values(value).flatMap(leavesOf)
      : [Number(value)];

  it('has a line for each value, and no other', () => {
    expect(rows.map(([, id, , from]) => `${id}@${from}`).sort()).toEqual(
      ALL_LEGAL_VALUES.map(({ id, from }) => `\`${id}\`@${from}`).sort(),
    );
    expect(table).toContain(`\`${RULES_VERSION}\``);
  });

  it.each(ALL_LEGAL_VALUES.map((value) => [`${value.id}@${value.from}`, value] as const))(
    'says of %s what the engine applies',
    (_, { id, from, value, status }) => {
      const row = rows.find((cells) => cells[1] === `\`${id}\`` && cells[3] === from) ?? [];
      expect(numbersOf(row[2] ?? '')).toEqual(expect.arrayContaining(leavesOf(value)));
      expect(row[7]).toBe(WORDS[status]);
    },
  );
});

describe('The values of a pay', () => {
  const at = (period: string, paymentDay: string) => legalValuesAt({ period, paymentDay });

  it('take the solidarity contribution of the day of the payment', () => {
    expect(at('2026-12', '2026-12-31').rules.solidarity.value.rate).toBe(50);
    expect(at('2026-12', '2027-01-01').rules.solidarity.value.rate).toBe(100);
    expect(at('2027-01', '2026-12-31').rules.solidarity.value.rate).toBe(50);
  });

  it('take the minimum wage of the month of the pay', () => {
    const december = at('2026-12', '2027-01-05').rules;
    expect(december.minimumMonthlyWage.value[48]).toBe(554_736);
    expect(december.minimumHourlyWage.value[40]).toBe(2_713);
    expect(at('2027-01', '2027-01-31').rules.minimumMonthlyWage.value[48]).toBe(582_400);
    expect(at('2028-06', '2028-06-30').rules.minimumMonthlyWage.value[40]).toBe(517_571);
  });

  it('hold until a later file replaces them', () => {
    const { rules, rulesVersion, period, paymentDay } = at('2028-06', '2028-06-30');
    expect(rules.solidarity.from).toBe('2027-01-01');
    expect(rules.cnssEmployee.from).toBe('2025-01-01');
    expect({ rulesVersion, period, paymentDay }).toEqual({
      rulesVersion: RULES_VERSION,
      period: '2028-06',
      paymentDay: '2028-06-30',
    });
  });

  it.each([
    ['a month before the first one', '2025-12', '2026-01-05'],
    ['a day of payment that no value covers', EARLIEST_PERIOD, '2024-12-31'],
  ])('refuse %s', (_, period, paymentDay) => {
    expect(() => at(period, paymentDay)).toThrow(NoLegalValueError);
  });

  it.each([
    ['2026-13', '2026-12-31'],
    ['2026-1', '2026-12-31'],
    ['2026-12', '2026-02-30'],
    ['2026-12', '31/12/2026'],
  ])('refuse the unreadable dates %s and %s', (period, paymentDay) => {
    expect(() => at(period, paymentDay)).toThrow(RangeError);
  });
});
