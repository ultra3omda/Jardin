import { z } from 'zod';

import type { Locale } from '@/i18n';

import { say } from './say';

/** Dinars are counted in thousandths. */
export const DECIMALS = 3;
/** What the API can hold: ten figures, three of them after the point. */
const HIGHEST_AMOUNT = 9_999_999.999;

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as typed on Arabic keyboards. */
const ARABIC_DIGIT = /[\u0660-\u0669\u06f0-\u06f9]/g;
/** Comma, Arabic decimal separator (٫) and Arabic comma (،). */
const DECIMAL_COMMA = /[,\u066b\u060c]/g;
const NUMBER = /^(?:\d+\.?\d*|\.\d+)$/;

/**
 * The amount somebody typed: with a comma or a point, in Latin or Arabic digits, with or
 * without spaces between the thousands. `null` when it is not a number, never a guess: a
 * French browser reads « 10,5 » as nothing in a field of numbers, or as 105.
 */
export function readAmount(typed: string): number | null {
  const number = typed
    // Both ranges hold the ten digits in order, on codes ending in 0-9.
    .replace(ARABIC_DIGIT, (digit) => String(digit.charCodeAt(0) & 0xf))
    .replace(DECIMAL_COMMA, '.')
    .replace(/\s/g, '');
  return NUMBER.test(number) ? Number(number) : null;
}

/** An amount as a field shows it before anything is typed: « 175,500 ». */
export function typedAmount(amount: number, locale: Locale): string {
  const text = amount.toFixed(DECIMALS);
  return locale === 'en' ? text : text.replace('.', ',');
}

export interface AmountRules {
  /** A till may be empty; nobody pays or bills nothing. */
  orZero?: boolean;
  /** What is left to pay, and how it reads in the sentence that refuses more. */
  atMost?: { amount: number; text: string };
}

/** A field where things are counted: whole, from one, in the digits of any keyboard. */
export const countField = ({ max }: { max: number }) =>
  z
    .string()
    .trim()
    .min(1)
    .transform((typed, context) => {
      const count = readAmount(typed);
      const problem = problemWithCount(count, max);
      if (count !== null && !problem) return count;
      context.addIssue({ code: z.ZodIssueCode.custom, ...problem });
      return z.NEVER;
    });

function problemWithCount(count: number | null, max: number): ReturnType<typeof say> | undefined {
  if (count === null) return say('number');
  if (!Number.isInteger(count)) return say('wholeNumber');
  if (count < 1) return say('atLeast', { min: 1 });
  return count > max ? say('atMost', { max }) : undefined;
}

/** A field where an amount is typed. The form holds the text, and sends the number. */
export const amountField = ({ orZero = false, atMost }: AmountRules = {}) =>
  z
    .string()
    .trim()
    .min(1)
    .transform((typed, context) => {
      const amount = readAmount(typed);
      const problem = problemWith(amount, orZero, atMost);
      if (amount !== null && !problem) return amount;
      context.addIssue({ code: z.ZodIssueCode.custom, ...problem });
      return z.NEVER;
    });

function problemWith(
  amount: number | null,
  orZero: boolean,
  atMost: AmountRules['atMost'],
): ReturnType<typeof say> | undefined {
  if (amount === null) return say('number');
  if (amount === 0 && !orZero) return say('moreThan', { min: 0 });
  if (Number(amount.toFixed(DECIMALS)) !== amount) return say('decimals');
  if (atMost && amount > atMost.amount) return say('balance', { balance: atMost.text });
  return amount > HIGHEST_AMOUNT ? say('atMost', { max: HIGHEST_AMOUNT }) : undefined;
}
