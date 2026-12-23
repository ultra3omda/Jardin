import { describe, expect, it } from 'vitest';

import { classesToJoin, groupByYear, yearToShow } from '../class-years';

const THIS_YEAR = '2026-2027';
const inYears = (...years: string[]) =>
  years.map((schoolYear, i) => ({ id: `c${i}`, name: 'CP-A', schoolYear }));

describe('groupByYear', () => {
  it('starts with the year in progress, then the next one, then the past from the latest', () => {
    const classes = inYears('2024-2025', '2027-2028', '2026-2027', '2025-2026');

    expect(groupByYear(classes, THIS_YEAR).map((year) => year.schoolYear)).toEqual([
      '2026-2027',
      '2027-2028',
      '2025-2026',
      '2024-2025',
    ]);
  });

  it('keeps the order of the classes inside a year', () => {
    const [cpA, cpB] = [
      { id: 'a', name: 'CP-A', schoolYear: THIS_YEAR },
      { id: 'b', name: 'CP-B', schoolYear: THIS_YEAR },
    ];

    expect(groupByYear([cpA, cpB], THIS_YEAR)).toEqual([
      { schoolYear: THIS_YEAR, classes: [cpA, cpB] },
    ]);
  });
});

describe('yearToShow', () => {
  it('is the year in progress when it has classes', () => {
    expect(yearToShow(inYears('2025-2026', '2026-2027', '2027-2028'), THIS_YEAR)).toBe(THIS_YEAR);
  });

  it('is the last year in August, before the new classes are created', () => {
    expect(yearToShow(inYears('2024-2025', '2025-2026'), THIS_YEAR)).toBe('2025-2026');
  });

  it('is the next year for a school that only prepared its opening', () => {
    expect(yearToShow(inYears('2027-2028'), THIS_YEAR)).toBe('2027-2028');
  });

  it('is the year in progress when there is no class at all', () => {
    expect(yearToShow([], THIS_YEAR)).toBe(THIS_YEAR);
  });
});

describe('classesToJoin', () => {
  it('leaves out the classes of a year that is over', () => {
    const classes = inYears('2025-2026', '2026-2027', '2027-2028');

    expect(classesToJoin(classes, THIS_YEAR).map((c) => c.schoolYear)).toEqual([
      '2026-2027',
      '2027-2028',
    ]);
  });

  it('offers the last classes as long as the new ones do not exist', () => {
    const classes = inYears('2024-2025', '2025-2026');

    expect(classesToJoin(classes, THIS_YEAR).map((c) => c.schoolYear)).toEqual(['2025-2026']);
  });
});
