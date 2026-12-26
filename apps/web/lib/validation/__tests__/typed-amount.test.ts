import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import type { Saying } from '../say';
import { amountField, countField, optionalAmountField } from '../typed-amount';

/** The sentence of `fields.errors` shown under the field, or the number that is sent. */
function answerOf(field: z.ZodTypeAny, typed: number | null): unknown {
  const read = field.safeParse(typed);
  if (read.success) return read.data;
  const [issue] = read.error.issues as [z.ZodIssue & Partial<Saying>];
  return issue.params?.sentence ?? issue.code;
}

describe('an amount', () => {
  it('is the number that was typed', () => {
    expect(answerOf(amountField(), 10.5)).toBe(10.5);
    expect(answerOf(amountField(), 0.001)).toBe(0.001);
    expect(answerOf(amountField({ orZero: true }), 0)).toBe(0);
  });

  it('is refused when it is empty, not a number, or nothing at all', () => {
    expect(answerOf(amountField(), null)).toBe('invalid_type');
    expect(answerOf(amountField({ orZero: true }), null)).toBe('invalid_type');
    expect(answerOf(amountField(), NaN)).toBe('invalid_type');
    expect(answerOf(amountField(), 0)).toBe('moreThan');
  });

  it('is never below zero', () => {
    expect(answerOf(amountField(), -5)).toBe('moreThan');
    expect(answerOf(amountField({ orZero: true }), -5)).toBe('atLeast');
  });

  it('is refused with a fourth decimal rather than rounded in silence', () => {
    expect(answerOf(amountField(), 10.1234)).toBe('decimals');
    expect(answerOf(amountField({ orZero: true }), 10.0001)).toBe('decimals');
  });

  it('is never more than what is left to pay', () => {
    const field = amountField({ atMost: { amount: 80.4, text: '80,400 TND' } });
    expect(answerOf(field, 80.4)).toBe(80.4);
    expect(answerOf(field, 80.401)).toBe('balance');
  });

  it('is never more than the books can hold', () => {
    expect(answerOf(amountField(), 9_999_999.999)).toBe(9_999_999.999);
    expect(answerOf(amountField(), 10_000_000)).toBe('atMost');
  });

  it('sends nothing, never zero, when its field may stay empty', () => {
    const field = optionalAmountField({ orZero: true });
    expect(answerOf(field, null)).toBeUndefined();
    expect(answerOf(field, 0)).toBe(0);
    expect(answerOf(field, NaN)).toBe('invalid_type');
  });
});

it('counts whole things, from one', () => {
  const quantity = countField({ max: 9_999 });
  expect(answerOf(quantity, 12)).toBe(12);
  expect(answerOf(quantity, 1.5)).toBe('invalid_type');
  expect(answerOf(quantity, 0)).toBe('too_small');
  expect(answerOf(quantity, 10_000)).toBe('too_big');
  expect(answerOf(quantity, null)).toBe('invalid_type');
});
