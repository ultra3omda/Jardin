import { describe, expect, it } from 'vitest';

import { computeBalance, computeLeaveDays } from './leave-days';

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);
const leave = (first: string, last: string) => ({ startDate: day(first), endDate: day(last) });

describe('the days of a leave', () => {
  it('are counted with the first and the last', () => {
    expect(computeLeaveDays(day('2026-07-01'), day('2026-07-01'))).toBe(1);
    expect(computeLeaveDays(day('2026-07-01'), day('2026-07-10'))).toBe(10);
  });

  it('are taken from the allowance of the year they fall in', () => {
    const taken = [leave('2026-07-01', '2026-07-05'), leave('2026-12-28', '2027-01-05')];

    expect(computeBalance(taken, 2026, 24)).toEqual({ takenDays: 9, remainingDays: 15 });
    expect(computeBalance(taken, 2027, 24)).toEqual({ takenDays: 5, remainingDays: 19 });
  });

  it('are counted once, even when two leaves share some', () => {
    const extended = [leave('2026-07-01', '2026-07-15'), leave('2026-07-01', '2026-07-10')];
    const within = [leave('2026-07-01', '2026-07-15'), leave('2026-07-03', '2026-07-04')];

    expect(computeBalance(extended, 2026, 24).takenDays).toBe(15);
    expect(computeBalance(within, 2026, 24).takenDays).toBe(15);
  });
});
