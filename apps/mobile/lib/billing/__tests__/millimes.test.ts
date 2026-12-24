import { gapOf, readAmount, sumOf } from '../millimes';

it.each([
  ['120,500', 120.5],
  ['1 450.5', 1450.5],
  ['٨٠٫٥', 80.5],
  ['0', 0],
  ['', null],
  ['douze', null],
  // A fourth decimal is refused rather than rounded in silence.
  ['1,2345', null],
])('reads « %s » as %s', (typed, amount) => {
  expect(readAmount(typed)).toBe(amount);
});

it('counts in millimes, where a sum is exact', () => {
  expect(sumOf([0.1, 0.2, 350.505])).toBe(350.805);
  expect(sumOf([])).toBe(0);
  expect(gapOf(900, 600.1)).toBe(-299.9);
  expect(gapOf(123.25, 123.25)).toBe(0);
});
