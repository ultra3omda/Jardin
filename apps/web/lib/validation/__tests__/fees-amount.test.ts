import { describe, expect, it } from 'vitest';
import type { ZodTypeAny } from 'zod';

import { amountIn, amountToType, feeAmount, optionalFeeAmount } from '../fees-amount';

/** The sentence a form shows for this text, or the amount it sends. */
function readBy(schema: ZodTypeAny, text: string): unknown {
  const read = schema.safeParse(text);
  if (read.success) return read.data;
  const [issue] = read.error.issues;
  return issue?.code === 'custom' ? issue.params?.sentence : issue?.code;
}

describe('an amount typed in a field', () => {
  it.each([
    ['80', 80],
    ['80,5', 80.5],
    ['80.500', 80.5],
    ['1 250,500', 1250.5],
    ['1\u202f250,500', 1250.5],
    ['٨٠٫٥', 80.5],
    ['۸۰،۵', 80.5],
    [',5', 0.5],
    ['12,', 12],
    ['0', 0],
  ])('« %s » is %d', (text, amount) => {
    expect(amountIn(text)).toBe(amount);
  });

  it.each(['', '   ', ',', '1,250,500', '80 TND', '12e3', 'NaN'])('« %s » is no amount', (text) => {
    expect(amountIn(text)).toBeNull();
  });

  it('is shown with the decimal sign of the language, and read back the same', () => {
    expect(amountToType(1250.5, 'fr')).toBe('1250,500');
    expect(amountToType(1250.5, 'en')).toBe('1250.500');
    expect(amountIn(amountToType(0.1 + 0.2, 'ar'))).toBe(0.3);
  });
});

describe('the amount of a fee', () => {
  it('is what was typed, zero included: a scholarship', () => {
    expect(readBy(feeAmount, '175,5')).toBe(175.5);
    expect(readBy(feeAmount, '0')).toBe(0);
  });

  it.each([
    ['', 'too_small'],
    ['quatre-vingts', 'number'],
    ['-5', 'atLeast'],
    ['10,0001', 'decimals'],
    ['10000000', 'atMost'],
  ])('refuses « %s », and says why', (text, sentence) => {
    expect(readBy(feeAmount, text)).toBe(sentence);
  });

  it('is nothing at all when a field that may stay empty is empty, never zero', () => {
    expect(readBy(optionalFeeAmount, '')).toBeUndefined();
    expect(readBy(optionalFeeAmount, '  ')).toBeUndefined();
    expect(readBy(optionalFeeAmount, '0')).toBe(0);
    expect(readBy(optionalFeeAmount, 'abc')).toBe('number');
  });
});
