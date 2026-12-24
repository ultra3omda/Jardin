import { describe, expect, it } from 'vitest';

import { promotionYears, yearOfThePupils } from './promotion-years';

const classOf = (schoolYear: string, studentCount?: number) => ({ schoolYear, studentCount });

describe('Years of a promotion', () => {
  it('starts from the year most pupils are in, even when the next one has its first pupils', () => {
    const classes = [classOf('2026-2027', 24), classOf('2026-2027', 28), classOf('2027-2028', 6)];

    expect(yearOfThePupils(classes, '2026-2027')).toBe('2026-2027');
    // In September the year has turned, and nobody has moved yet.
    expect(yearOfThePupils(classes, '2027-2028')).toBe('2026-2027');
  });

  it('starts from the year in progress when nobody is in a class', () => {
    expect(yearOfThePupils([classOf('2025-2026', 0)], '2026-2027')).toBe('2026-2027');
  });

  it('offers the next years, with or without classes', () => {
    expect(promotionYears([classOf('2025-2026')], '2026-2027')).toEqual([
      '2025-2026',
      '2026-2027',
      '2027-2028',
      '2028-2029',
    ]);
  });
});
