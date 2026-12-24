import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { IsAmount } from './is-amount';

class Payment {
  @IsAmount() amount!: unknown;
}

class Till {
  @IsAmount({ orZero: true }) amount!: unknown;
}

const accepts = (dto: Payment | Till, amount: unknown): boolean =>
  validateSync(Object.assign(dto, { amount })).length === 0;

describe('IsAmount', () => {
  it.each([0.001, 0.1, 10.55, 1450.5, 299.501, 9_999_999.999])('accepts %s', (amount) => {
    expect(accepts(new Payment(), amount)).toBe(true);
  });

  it.each([0, -5, 0.0001, 1e-7, 10.1234, 10_000_000, NaN, Infinity, '10', null, undefined])(
    'refuses %s',
    (amount) => {
      expect(accepts(new Payment(), amount)).toBe(false);
    },
  );

  it('lets a till be empty, never below zero', () => {
    expect(accepts(new Till(), 0)).toBe(true);
    expect(accepts(new Till(), -0.001)).toBe(false);
  });
});
