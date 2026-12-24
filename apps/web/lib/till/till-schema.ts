import { z } from 'zod';

import { say } from '@/lib/validation/say';
import { amountField, readAmount } from '@/lib/validation/typed-amount';

/** As long as the API accepts. */
export const LONGEST_NOTE = 500;
export const LONGEST_LABEL = 160;
export const MOVEMENT_KINDS = ['INCOME', 'EXPENSE'] as const;
const MILLIMES = 1000;

const note = z.string().trim().max(LONGEST_NOTE);

/** An empty field is not an empty till: somebody has to have looked. */
export const openingSchema = z.object({
  openingFloat: amountField({ orZero: true }),
  notes: note,
});

export const movementSchema = z.object({
  kind: z.enum(MOVEMENT_KINDS),
  amount: amountField(),
  label: z.string().trim().min(1).max(LONGEST_LABEL),
});

/** Counted less expected, to the millime: below zero, money is missing. */
export const gapOf = (expected: number, counted: number): number =>
  (Math.round(counted * MILLIMES) - Math.round(expected * MILLIMES)) / MILLIMES;

/** The same while the count is being typed; nothing until it is an amount. */
export function typedGap(expected: number, typed: string): number | undefined {
  const counted = readAmount(typed);
  return counted === null ? undefined : gapOf(expected, counted);
}

/** What was counted. A difference has to be explained. */
export const countSchema = (expected: number) =>
  z
    .object({ countedAmount: amountField({ orZero: true }), notes: note })
    .refine(({ countedAmount, notes }) => gapOf(expected, countedAmount) === 0 || notes !== '', {
      path: ['notes'],
      ...say('required'),
    });
