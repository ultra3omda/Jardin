import { describe, expect, it } from 'vitest';

import { isMonthToSimulate, simulationMonths } from './simulation';

describe('The months of a simulation', () => {
  it('go from the first known rules to the end of next year', () => {
    expect(simulationMonths('2027-01-01')).toEqual({ first: '2026-01', last: '2028-12' });
  });

  it('include both ends, and nothing beyond', () => {
    const today = '2027-06-30';
    expect(isMonthToSimulate('2026-01', today)).toBe(true);
    expect(isMonthToSimulate('2028-12', today)).toBe(true);
    expect(isMonthToSimulate('2025-12', today)).toBe(false);
    expect(isMonthToSimulate('2029-01', today)).toBe(false);
  });
});
