import { z } from 'zod';

import type { Locale } from '@/i18n';

import { say } from './say';

/** A dinar is a thousand millimes. */
const DECIMALS = 3;
/** What the API can hold: ten figures, three of them after the point. */
const HIGHEST_AMOUNT = 9_999_999.999;

/** Where the digits of the Arabic and of the Persian keyboards begin. */
const OTHER_ZEROS = [0x0660, 0x06f0];
const DIGITS = 10;
const DECIMAL_SIGNS = /[,،٫]/;
const AMOUNT = /^-?(?:\d+\.?\d*|\.\d+)$/;

function inLatinDigits(text: string): string {
  return Array.from(text, (sign) => {
    const code = sign.charCodeAt(0);
    const zero = OTHER_ZEROS.find((first) => code >= first && code < first + DIGITS);
    return zero === undefined ? sign : String(code - zero);
  }).join('');
}

/**
 * The amount somebody wrote: « 1 250,500 », « 1250.5 » or « ١٢٥٠٫٥ ». `null` when it is not one,
 * an empty text included: `Number('')` is zero, and a fee of zero is a scholarship.
 */
export function amountIn(text: string): number | null {
  const written = inLatinDigits(text).replace(/\s/g, '').replace(DECIMAL_SIGNS, '.');
  return AMOUNT.test(written) ? Number(written) : null;
}

/** An amount as a field shows it, ready to be corrected: « 1250,500 ». */
export function amountToType(amount: number, locale: Locale): string {
  const written = amount.toFixed(DECIMALS);
  return locale === 'en' ? written : written.replace('.', ',');
}

function problemWith(amount: number | null): ReturnType<typeof say> | undefined {
  if (amount === null) return say('number');
  if (amount < 0) return say('atLeast', { min: 0 });
  if (Number(amount.toFixed(DECIMALS)) !== amount) return say('decimals');
  return amount > HIGHEST_AMOUNT ? say('atMost', { max: HIGHEST_AMOUNT }) : undefined;
}

function read(text: string, context: z.RefinementCtx): number {
  const amount = amountIn(text);
  const problem = problemWith(amount);
  if (amount !== null && !problem) return amount;
  context.addIssue({ code: z.ZodIssueCode.custom, ...problem });
  return z.NEVER;
}

/** The field of an amount: it holds a text, and sends a number. Zero counts. */
export const feeAmount = z.string().trim().min(1).transform(read);

/** The same field when it may stay empty, which sends nothing. */
export const optionalFeeAmount = z
  .string()
  .trim()
  .transform((text, context) => (text === '' ? undefined : read(text, context)));
