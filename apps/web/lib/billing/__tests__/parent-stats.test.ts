import { describe, expect, it } from 'vitest';

import { familyTotals } from '../parent-stats';

const of = (paidAmount: number, balance: number, isOverdue = false) => ({
  paidAmount,
  balance,
  isOverdue,
});

describe('familyTotals', () => {
  it('is nothing without any invoice', () => {
    expect(familyTotals([])).toEqual({ paid: 0, left: 0, late: 0 });
  });

  it('counts what came in, and what is left of a part-paid invoice', () => {
    expect(familyTotals([of(100, 250.5, true), of(350.5, 0), of(0, 80)])).toEqual({
      paid: 450.5,
      left: 330.5,
      late: 250.5,
    });
  });

  it('adds millimes without losing one', () => {
    expect(familyTotals([of(0.1, 0), of(0.2, 0)]).paid).toBe(0.3);
  });
});
