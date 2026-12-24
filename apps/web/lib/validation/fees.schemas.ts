import { z } from 'zod';

import { FEE_CATEGORIES, FEE_RECURRENCES } from '@/lib/api/fees';

import { feeAmount } from './fees-amount';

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

const SCHOOL_YEAR_PATTERN = /^\d{4}-\d{4}$/;

export const bulkAssignSchema = z
  .object({
    feeTypeId: z.string().min(1, 'Frais requis'),
    target: z.enum(['class', 'level']),
    classId: z.string().optional(),
    level: z.string().trim().max(60).optional(),
    schoolYear: z
      .string()
      .trim()
      .regex(SCHOOL_YEAR_PATTERN, 'Format attendu : AAAA-AAAA (ex. 2025-2026)'),
    installments: z.coerce
      .number({ invalid_type_error: 'Nombre invalide' })
      .int('Nombre entier requis')
      .min(1, 'Au moins 1 échéance')
      .max(12, 'Maximum 12 échéances'),
    amount: z.coerce.number().min(0).optional(),
    advanceAmount: z.coerce.number().min(0).optional(),
  })
  .refine((v) => (v.target === 'class' ? !!v.classId : true), {
    message: 'Sélectionnez une classe',
    path: ['classId'],
  })
  .refine((v) => (v.target === 'level' ? !!v.level?.trim() : true), {
    message: 'Indiquez un niveau',
    path: ['level'],
  });
export type BulkAssignValues = z.infer<typeof bulkAssignSchema>;
