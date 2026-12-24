import { z } from 'zod';

import { FEE_CATEGORIES, FEE_RECURRENCES } from '@/lib/api/fees';

import { say } from './say';
import { amountField, optionalAmountField } from './typed-amount';

export const MAX_FEE_NAME_LENGTH = 120;
/** A fee of zero is a scholarship. */
const FEE_AMOUNT = { orZero: true };

/** A fee of the catalogue. */
export const feeTypeSchema = z.object({
  name: z.string().trim().min(1).max(MAX_FEE_NAME_LENGTH),
  recurrence: z.enum(FEE_RECURRENCES),
  defaultAmount: amountField(FEE_AMOUNT),
  schoolYear: z.string(),
  /** Empty for everybody. */
  level: z.string(),
  category: z.enum(FEE_CATEGORIES),
});
export type FeeTypeValues = z.infer<typeof feeTypeSchema>;

/** What a pupil owes for a fee, corrected. */
export const feeTotalSchema = z.object({ totalAmount: amountField(FEE_AMOUNT) });
export type FeeTotalValues = z.infer<typeof feeTotalSchema>;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A fee, for a class or for a level, and how it is paid. */
export const assignFeeSchema = z.object({
  feeTypeId: z.string().refine(Boolean, say('choose')),
  target: z.enum(['class', 'level']),
  /** The id of the class, or the level. */
  chosen: z.string().refine(Boolean, say('choose')),
  /** Empty for the amount of the catalogue. */
  amount: optionalAmountField(FEE_AMOUNT),
  installments: z.string().transform(Number),
  firstDueDate: z.string().refine((typed) => ISO_DAY.test(typed), say('day')),
  advanceAmount: optionalAmountField(FEE_AMOUNT),
});
export type TypedAssignFee = z.input<typeof assignFeeSchema>;
export type AssignFeeValues = z.output<typeof assignFeeSchema>;

export const NOTHING_CHOSEN: TypedAssignFee = {
  feeTypeId: '',
  target: 'class',
  chosen: '',
  amount: null,
  installments: '1',
  firstDueDate: '',
  advanceAmount: null,
};
