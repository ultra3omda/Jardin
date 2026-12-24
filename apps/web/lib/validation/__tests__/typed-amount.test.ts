import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { Saying } from '../say';
import { amountField, countField, readAmount, typedAmount } from '../typed-amount';

describe('readAmount', () => {
  it.each([
    ['12.5', 12.5],
    ['12,500', 12.5],
    [' 1 450,5 ', 1450.5],
    // The space between the thousands of a French amount, copied from the screen.
    ['1\u202f450,500', 1450.5],
    ['1\u00a0450,500', 1450.5],
    ['12,', 12],
    [',5', 0.5],
    ['0', 0],
    ['\u0661\u0662\u066b\u0665', 12.5],
    ['\u06f1\u06f2\u060c\u06f5', 12.5],
  ])('reads %j as %d', (typed, amount) => {
    expect(readAmount(typed)).toBe(amount);
  });

  it.each(['', '  ', ',', 'abc', '12 dinars', '1,234.500', '-5', '1e3', 'Infinity'])(
    'does not guess what %j means',
    (typed) => {
      expect(readAmount(typed)).toBeNull();
    },
  );
});

describe('typedAmount', () => {
  it('fills a field the way its reader writes, with the three decimals of the dinar', () => {
    expect(typedAmount(1175.5, 'fr')).toBe('1175,500');
    expect(typedAmount(1175.5, 'es')).toBe('1175,500');
    expect(typedAmount(1175.5, 'ar')).toBe('1175,500');
    expect(typedAmount(1175.5, 'en')).toBe('1175.500');
  });

  it('gives back the same amount once read', () => {
    expect(readAmount(typedAmount(0.001, 'fr'))).toBe(0.001);
  });
});

/** The sentence of `fields.errors` shown under the field, or the number that is sent. */
function answerOf(field: z.ZodType<number, z.ZodTypeDef, string>, typed: string) {
  const read = field.safeParse(typed);
  if (read.success) return read.data;
  const [issue] = read.error.issues as [z.ZodIssue & Partial<Saying>];
  return issue.params?.sentence ?? issue.code;
}

describe('countField', () => {
  it('counts whole things, in any digits', () => {
    const quantity = countField({ max: 9_999 });
    expect(answerOf(quantity, '12')).toBe(12);
    expect(answerOf(quantity, '\u0661\u0662')).toBe(12);
    expect(answerOf(quantity, '1,5')).toBe('wholeNumber');
    expect(answerOf(quantity, '0')).toBe('atLeast');
    expect(answerOf(quantity, '10000')).toBe('atMost');
    expect(answerOf(quantity, 'deux')).toBe('number');
  });
});

describe('amountField', () => {
  it('gives the number that was typed', () => {
    expect(answerOf(amountField(), '10,5')).toBe(10.5);
    expect(answerOf(amountField({ orZero: true }), '0')).toBe(0);
  });

  it('refuses what is empty, not a number, or nothing at all', () => {
    expect(answerOf(amountField(), ' ')).toBe('too_small');
    expect(answerOf(amountField(), 'dix')).toBe('number');
    expect(answerOf(amountField(), '0')).toBe('moreThan');
    expect(answerOf(amountField(), '0,000')).toBe('moreThan');
  });

  it('refuses a fourth decimal rather than rounding it in silence', () => {
    expect(answerOf(amountField(), '10,1234')).toBe('decimals');
    expect(answerOf(amountField(), '10,1230')).toBe(10.123);
  });

  it('refuses more than what is left to pay', () => {
    const field = amountField({ atMost: { amount: 80.4, text: '80,400 TND' } });
    expect(answerOf(field, '80,4')).toBe(80.4);
    expect(answerOf(field, '80,401')).toBe('balance');
  });

  it('refuses more than the books can hold', () => {
    expect(answerOf(amountField(), '9999999,999')).toBe(9_999_999.999);
    expect(answerOf(amountField(), '10000000')).toBe('atMost');
  });
});
