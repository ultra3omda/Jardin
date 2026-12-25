import { z } from 'zod';

import { say } from './say';

/** Dinars are counted in thousandths. */
export const DECIMALS = 3;
/** What the API can hold: ten figures, three of them after the point. */
const HIGHEST_AMOUNT = 9_999_999.999;

export interface AmountRules {
  /** A till may be empty, and a fee of zero is a scholarship; nobody pays or bills nothing. */
  orZero?: boolean;
  /** What is left to pay, and how it reads in the sentence that refuses more. */
  atMost?: { amount: number; text: string };
}

/** Whether it is an amount that can be paid: a fourth decimal is worth no coin. */
export const isInMillimes = (amount: number | null | undefined): amount is number =>
  typeof amount === 'number' && Number(amount.toFixed(DECIMALS)) === amount;

/** Things that are counted, from one, as `NumberInput` gives them. */
export const countField = ({ max }: { max: number }) => z.number().int().min(1).max(max);

/** An amount as `AmountInput` gives it: a field left empty holds none, which is not zero. */
export const amountField = ({ orZero = false, atMost }: AmountRules = {}) =>
  z.number().superRefine((amount, context) => {
    const problem = problemWith(amount, orZero, atMost);
    if (problem) context.addIssue({ code: z.ZodIssueCode.custom, ...problem });
  });

/** The same when it may stay empty, which sends nothing. */
export const optionalAmountField = (rules?: AmountRules) =>
  amountField(rules)
    .nullable()
    .transform((amount) => amount ?? undefined);

function problemWith(
  amount: number,
  orZero: boolean,
  atMost: AmountRules['atMost'],
): ReturnType<typeof say> | undefined {
  if (amount < 0 && orZero) return say('atLeast', { min: 0 });
  if (amount <= 0 && !orZero) return say('moreThan', { min: 0 });
  if (!isInMillimes(amount)) return say('decimals');
  if (atMost && amount > atMost.amount) return say('balance', { balance: atMost.text });
  return amount > HIGHEST_AMOUNT ? say('atMost', { max: HIGHEST_AMOUNT }) : undefined;
}
