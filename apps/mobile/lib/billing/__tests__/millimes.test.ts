jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import i18n from '@/lib/i18n';
import { gapOf, isTooPrecise, readAmount, readCount, sumOf, timesOf } from '../millimes';

afterEach(() => i18n.changeLanguage('fr'));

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

it.each([
  ['en', '1,450', 1450],
  ['en', '1,450.500', 1450.5],
  ['es', '1.450', 1450],
  ['ar', '1.450,500', 1450.5],
  ['fr', '1.450', 1.45],
])('reads in %s « %s » the way the app writes it: %d', async (language, typed, amount) => {
  await i18n.changeLanguage(language);

  expect(readAmount(typed)).toBe(amount);
});

it.each([
  ['1,2345', true],
  ['1,234', false],
  ['1,2340', false],
  ['douze', false],
  ['', false],
])('« %s » goes below the millime: %s', (typed, isIt) => {
  expect(isTooPrecise(typed)).toBe(isIt);
});

it('counts in millimes, where a sum is exact', () => {
  expect(sumOf([0.1, 0.2, 350.505])).toBe(350.805);
  expect(sumOf([])).toBe(0);
  expect(gapOf(900, 600.1)).toBe(-299.9);
  expect(gapOf(123.25, 123.25)).toBe(0);
  expect(timesOf(3, 19.1)).toBe(57.3);
});

it.each([
  ['3', 3],
  ['٣', 3],
  ['9999', 9999],
  ['10000', null],
  ['0', null],
  ['1,5', null],
  ['', null],
])('reads « %s » things as %s', (typed, count) => {
  expect(readCount(typed)).toBe(count);
});
