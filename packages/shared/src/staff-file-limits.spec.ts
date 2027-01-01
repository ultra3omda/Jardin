import { describe, expect, it } from 'vitest';

import { isLeaveTooFar, isMonthToCome } from './staff-file-limits';

describe('isMonthToCome', () => {
  it('is false for the month of today and those before, true for the next one', () => {
    expect(isMonthToCome('2026-11', '2026-12-31')).toBe(false);
    expect(isMonthToCome('2026-12', '2026-12-31')).toBe(false);
    expect(isMonthToCome('2027-01', '2026-12-31')).toBe(true);
    expect(isMonthToCome('2027-01', '2027-01-01')).toBe(false);
  });
});

describe('isLeaveTooFar', () => {
  const TODAY = '2026-12-31';

  it('lets through what people really ask for', () => {
    expect(isLeaveTooFar('2026-11-02', '2026-11-20', TODAY)).toBe(false);
    expect(isLeaveTooFar('2027-07-01', '2027-08-31', TODAY)).toBe(false);
    expect(isLeaveTooFar('2027-01-01', '2028-01-01', TODAY)).toBe(false);
  });

  it('stops a year typed wrong, and a leave of more than a year', () => {
    expect(isLeaveTooFar('2026-07-01', '2062-07-10', TODAY)).toBe(true);
    expect(isLeaveTooFar('2019-07-01', '2019-07-10', TODAY)).toBe(true);
    expect(isLeaveTooFar('2027-01-01', '2028-01-02', TODAY)).toBe(true);
  });
});
