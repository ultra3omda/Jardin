import { z } from 'zod';

import { FEE_CATEGORIES, FEE_RECURRENCES } from '@/lib/api/fees';

import { feeAmount, optionalFeeAmount } from './fees-amount';
import { say } from './say';

export const MAX_FEE_NAME_LENGTH = 120;

/** A fee of the catalogue. The fields hold texts; the amount is a number once read. */
export const feeTypeSchema = z.object({
  name: z.string().trim().min(1).max(MAX_FEE_NAME_LENGTH),
  recurrence: z.enum(FEE_RECURRENCES),
  defaultAmount: feeAmount,
  schoolYear: z.string(),
  /** Empty for everybody. */
  level: z.string(),
  category: z.enum(FEE_CATEGORIES),
});
export type TypedFeeType = z.input<typeof feeTypeSchema>;
export type FeeTypeValues = z.output<typeof feeTypeSchema>;

/** What a pupil owes for a fee, corrected. */
export const feeTotalSchema = z.object({ totalAmount: feeAmount });
export type TypedFeeTotal = z.input<typeof feeTotalSchema>;
export type FeeTotalValues = z.output<typeof feeTotalSchema>;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A fee, for a class or for a level, and how it is paid. */
export const assignFeeSchema = z.object({
  feeTypeId: z.string().refine(Boolean, say('choose')),
  target: z.enum(['class', 'level']),
  /** The id of the class, or the level. */
  chosen: z.string().refine(Boolean, say('choose')),
  /** Empty for the amount of the catalogue. */
  amount: optionalFeeAmount,
  installments: z.string().transform(Number),
  firstDueDate: z.string().refine((typed) => ISO_DAY.test(typed), say('day')),
  advanceAmount: optionalFeeAmount,
});
export type TypedAssignFee = z.input<typeof assignFeeSchema>;
export type AssignFeeValues = z.output<typeof assignFeeSchema>;

export const NOTHING_CHOSEN: TypedAssignFee = {
  feeTypeId: '',
  target: 'class',
  chosen: '',
  amount: '',
  installments: '1',
  firstDueDate: '',
  advanceAmount: '',
};
