import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { IsAmount } from './is-amount';

class Payment {
  @IsAmount() amount!: number;
}

class Till {
  @IsAmount({ orZero: true }) amount!: number;
}

/** Reads a body the way the validation pipe does, which converts values to the declared type. */
function accepts(dto: typeof Payment | typeof Till, amount: unknown): boolean {
  const read = plainToInstance(dto, { amount }, { enableImplicitConversion: true });
  return validateSync(read).length === 0;
}

describe('IsAmount', () => {
  it.each([0.001, 0.1, 10.55, 1450.5, 299.501, 9_999_999.999])('accepts %s', (amount) => {
    expect(accepts(Payment, amount)).toBe(true);
  });

  it.each([0, -5, 0.0001, 1e-7, 10.1234, 10_000_000, NaN, Infinity, null, undefined])(
    'refuses %s',
    (amount) => {
      expect(accepts(Payment, amount)).toBe(false);
    },
  );

  // Converted, they would be a payment of one dinar, of ten, and an empty till.
  it.each([true, '10', '', [], [5]])('refuses %j, which is not a number', (amount) => {
    expect(accepts(Payment, amount)).toBe(false);
    expect(accepts(Till, amount)).toBe(false);
  });

  it('lets a till be empty, never below zero', () => {
    expect(accepts(Till, 0)).toBe(true);
    expect(accepts(Till, -0.001)).toBe(false);
  });
});
