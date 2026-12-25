/** An amount is read the way the page writes it. */
import { describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';

import { formatsOf } from '../use-formats';

const read = (locale: Locale, typed: string) => formatsOf(locale, 'Africa/Tunis').readAmount(typed);

/** An amount without its currency, nor the marks that only give a direction. */
const FIGURES = /\d[\d.,\s]*\d|\d/;

it.each(['fr', 'en', 'es', 'ar'] as const)('reads back what is written in %s', (locale) => {
  const { money, mark } = formatsOf(locale, 'Africa/Tunis');

  for (const amount of [0, 0.5, 5, 45.25, 999.999, 1000, 1450.5, 12_345.678, 1_234_567.89]) {
    expect(read(locale, FIGURES.exec(money(amount))?.[0] ?? '')).toBe(amount);
    expect(read(locale, mark(amount, 3))).toBe(amount);
  }
});

describe('what stands before three digits', () => {
  it.each<[Locale, string, number]>([
    ['en', '1,450', 1450],
    ['en', '1,234,567.89', 1_234_567.89],
    ['es', '1.450', 1450],
    ['es', '12.345,5', 12_345.5],
    ['ar', '1.450', 1450],
    ['fr', '1 450', 1450],
  ])('sets the thousands apart when it does in the language: in %s, « %s »', (...typed) => {
    const [locale, text, amount] = typed;
    expect(read(locale, text)).toBe(amount);
  });

  it.each<[Locale, string]>([
    ['en', '1.450'],
    ['fr', '1,450'],
    ['fr', '1.450'],
    ['es', '1,450'],
    ['ar', '1,450'],
  ])('sets the decimals apart when it does not: in %s, « %s »', (locale, typed) => {
    expect(read(locale, typed)).toBe(1.45);
  });

  it.each<[Locale, string, number]>([
    ['en', '1450,750', 1450.75],
    ['en', '0,500', 0.5],
    ['en', '12,5', 12.5],
    ['en', ',250', 0.25],
    ['es', '1450.750', 1450.75],
    ['ar', '0.500', 0.5],
  ])('is a decimal sign where no thousands can be: in %s, « %s »', (locale, typed, amount) => {
    expect(read(locale, typed)).toBe(amount);
  });
});

it.each(['fr', 'en', 'es', 'ar'] as const)(
  'takes the signs of an Arabic keyboard for what they are in %s',
  (locale) => {
    expect(read(locale, '١٬٤٥٠٫٥٠٠')).toBe(1450.5);
    expect(read(locale, '١٫٤٥٠')).toBe(1.45);
  },
);

it('keeps the fourth decimal, for the form to refuse it', () => {
  expect(read('en', '1,4505')).toBe(1.4505);
  expect(read('en', '1,450.5001')).toBe(1450.5001);
});

it.each<[Locale, string]>([
  ['en', '1,45,000'],
  ['en', '1,450,50'],
  ['es', '1,450.500'],
  ['ar', '1.450.50'],
  ['fr', '1.450,500'],
  ['fr', '1,450,500'],
  ['en', 'a thousand'],
])('does not guess: in %s, « %s »', (locale, typed) => {
  expect(read(locale, typed)).toBeNaN();
});

it('holds nothing when nothing is typed', () => {
  expect(read('en', ' ')).toBeNull();
});
