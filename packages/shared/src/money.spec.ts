import { describe, expect, it } from 'vitest';

import { formatMoney } from './money';

/** The spaces of an amount are not those of the keyboard, and Arabic adds invisible marks. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200e\u200f]/g, '');

describe('formatMoney', () => {
  it.each([
    ['fr', '1 450,500 TND'],
    ['en', 'TND 1,450.500'],
    ['es', '1450,500 TND'],
    ['ar', '1.450,500 د.ت'],
  ] as const)('writes dinars as they are read in %s', (locale, expected) => {
    expect(plain(formatMoney(1450.5, 'TND', locale))).toBe(expected);
  });

  it('leaves the full stop to the sentence that it ends', () => {
    expect(plain(`المجموع: ${formatMoney(12, 'TND', 'ar')}.`)).toBe('المجموع: 12,000 د.ت.');
    expect(plain(`المجموع: ${formatMoney(12, 'EUR', 'ar')}.`)).toBe('المجموع: 12,00 €.');
  });

  it('gives each currency its own decimals', () => {
    expect(plain(formatMoney(12, 'EUR'))).toBe('12,00 €');
    expect(plain(formatMoney(12))).toBe('12,000 TND');
  });

  it('still shows an amount whose currency was typed by hand', () => {
    expect(plain(formatMoney(1450.5, 'DT'))).toBe('1 450,500 DT');
    expect(plain(formatMoney(3, ''))).toBe('3,000');
  });
});
