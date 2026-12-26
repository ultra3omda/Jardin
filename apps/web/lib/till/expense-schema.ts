import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { z } from 'zod';

import { say } from '@/lib/validation/say';
import { amountField } from '@/lib/validation/typed-amount';

/** As long as the API accepts. */
export const LONGEST = {
  category: 120,
  reference: 100,
  notes: 1000,
  name: 160,
  phone: 60,
  email: 200,
  taxId: 60,
} as const;

/** What can change once an expense is recorded. `today` is that of the school. */
export const expenseDetailsSchema = (today: string) =>
  z.object({
    category: z.string().trim().min(1).max(LONGEST.category),
    paidAt: z
      .string()
      .min(1)
      .refine((day) => day <= today, say('notInFuture')),
    supplierId: z.string(),
    reference: z.string().trim().max(LONGEST.reference),
    notes: z.string().trim().max(LONGEST.notes),
  });

export const expenseSchema = (today: string) =>
  expenseDetailsSchema(today).extend({
    amount: amountField(),
    method: z.enum(PAYMENT_METHODS),
  });

export const supplierSchema = z.object({
  name: z.string().trim().min(1).max(LONGEST.name),
  phone: z.string().trim().max(LONGEST.phone),
  email: z.string().trim().email().max(LONGEST.email).or(z.literal('')),
  taxId: z.string().trim().max(LONGEST.taxId),
  notes: z.string().trim().max(LONGEST.notes),
});
