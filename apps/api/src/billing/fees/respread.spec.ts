import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { respread } from './respread';

const spread = (rest: number, amounts: number[]) =>
  respread(
    new Prisma.Decimal(rest),
    amounts.map((amount) => new Prisma.Decimal(amount)),
  ).map((share) => share.toNumber());

describe('What is left of a new amount, over the instalments that may change', () => {
  it('follows what each of them was', () => {
    expect(spread(810, [300, 200, 200, 200])).toEqual([270, 180, 180, 180]);
  });

  it('gives what does not divide to the first, and loses no millime', () => {
    expect(spread(100, [300, 300, 300])).toEqual([33.334, 33.333, 33.333]);
    expect(spread(850.001, [100, 100, 100]).reduce((sum, share) => sum + share * 1000, 0)).toBe(
      850_001,
    );
  });

  it('is shared evenly when they were all worth nothing', () => {
    expect(spread(900, [0, 0, 0])).toEqual([300, 300, 300]);
  });

  it('may be nothing', () => {
    expect(spread(0, [300, 300])).toEqual([0, 0]);
  });

  it('stays exact for the highest amounts', () => {
    const shares = spread(9_999_999.999, [3_333_333.333, 3_333_333.333, 3_333_333.333]);

    expect(shares).toEqual([3_333_333.333, 3_333_333.333, 3_333_333.333]);
  });
});
