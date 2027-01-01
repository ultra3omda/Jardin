import { describe, expect, it } from 'vitest';

import {
  dividedBy,
  fromMillimes,
  partOf,
  repeated,
  shareOf,
  sumOf,
  sumOfShares,
  toMillimes,
} from './millimes';

describe('An amount read from its text', () => {
  it.each([
    ['1450.5', 1450500],
    ['1450', 1450000],
    ['0', 0],
    ['0.001', 1],
    ['582.400', 582400],
    ['9007199254740.991', Number.MAX_SAFE_INTEGER],
  ])('%s is %i millimes', (text, millimes) => {
    expect(toMillimes(text)).toBe(millimes);
  });

  it.each(['1.2345', '', ' 12', '12,5', '-3', '1e3', '.5', '5.', 'abc', '9007199254740.992'])(
    'refuses "%s"',
    (text) => {
      expect(() => toMillimes(text)).toThrow(RangeError);
    },
  );
});

describe('An amount written with its three decimals', () => {
  it.each([
    [1235499, '1235.499'],
    [1450500, '1450.500'],
    [7, '0.007'],
    [0, '0.000'],
    [-1005, '-1.005'],
  ])('%i is %s', (millimes, text) => {
    expect(fromMillimes(millimes)).toBe(text);
  });

  it('refuses a fraction of a millime', () => {
    expect(() => fromMillimes(1.5)).toThrow(RangeError);
  });
});

describe('A share of an amount', () => {
  it('is rounded to the nearest millime', () => {
    expect(shareOf(582400, 968)).toBe(56376);
    expect(shareOf(582400, 918)).toBe(53464);
  });

  it('rounds half a millime up', () => {
    expect(shareOf(5, 1000)).toBe(1);
    expect(shareOf(4, 1000)).toBe(0);
  });

  it('stays exact when the product passes the safe integers', () => {
    expect(shareOf(Number.MAX_SAFE_INTEGER, 10000)).toBe(Number.MAX_SAFE_INTEGER);
    expect(shareOf(9_000_000_000_000_001, 5000)).toBe(4_500_000_000_000_001);
  });

  it('refuses what is not a whole, positive amount', () => {
    expect(() => shareOf(0.5, 1000)).toThrow(RangeError);
    expect(() => shareOf(-5, 1000)).toThrow(RangeError);
    expect(() => shareOf(5, 9.68)).toThrow(RangeError);
  });

  it('rounds the sum of several shares once', () => {
    expect(
      sumOfShares([
        { amount: 4, rate: 1000 },
        { amount: 4, rate: 1000 },
      ]),
    ).toBe(1);
    expect(sumOfShares([])).toBe(0);
  });
});

describe('An amount divided, prorated, repeated or added', () => {
  it('divides the tax of a year between its pays', () => {
    expect(dividedBy(3169200, 12)).toBe(264100);
    expect(dividedBy(6, 12)).toBe(1);
    expect(dividedBy(5, 12)).toBe(0);
    expect(() => dividedBy(5, 0)).toThrow(RangeError);
  });

  it('takes seven days out of thirty', () => {
    expect(partOf(1200000, 7, 30)).toBe(280000);
    expect(partOf(900000, 1, 28)).toBe(32143);
  });

  it('refuses a total that is no longer a safe integer', () => {
    expect(repeated(2000000, 12)).toBe(24000000);
    expect(() => repeated(Number.MAX_SAFE_INTEGER, 2)).toThrow(RangeError);
    expect(sumOf([1, 2, 3])).toBe(6);
    expect(() => sumOf([Number.MAX_SAFE_INTEGER, 1])).toThrow(RangeError);
  });
});
