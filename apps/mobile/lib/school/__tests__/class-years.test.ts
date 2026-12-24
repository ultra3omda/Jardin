import { classesToJoin, yearsOf, yearToShow } from '../class-years';

const inYears = (...years: string[]) => years.map((schoolYear, id) => ({ id, schoolYear }));

describe('School years of the classes', () => {
  it('begin with the one in progress, then the next, then the past from the latest', () => {
    const classes = inYears('2024-2025', '2027-2028', '2026-2027', '2025-2026', '2026-2027');

    expect(yearsOf(classes, '2026-2027')).toEqual([
      '2026-2027',
      '2027-2028',
      '2025-2026',
      '2024-2025',
    ]);
  });

  it.each([
    ['the one in progress', ['2025-2026', '2026-2027'], '2026-2027'],
    [
      'the last one in August, before the new classes exist',
      ['2024-2025', '2025-2026'],
      '2025-2026',
    ],
    ['the next one for a school that is preparing its first year', ['2027-2028'], '2027-2028'],
    ['the one in progress for a school without classes', [], '2026-2027'],
  ])('open on %s', (_which, years, expected) => {
    expect(yearToShow(inYears(...years), '2026-2027')).toBe(expected);
  });
});

describe('Classes a pupil can join', () => {
  it('are those of this year and of the next, not of a year that is over', () => {
    const classes = inYears('2025-2026', '2027-2028', '2026-2027');

    expect(classesToJoin(classes, '2026-2027').map(({ schoolYear }) => schoolYear)).toEqual([
      '2026-2027',
      '2027-2028',
    ]);
  });
});
