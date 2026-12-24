import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { z } from 'zod';

import { say } from '@/lib/validation/say';
import { amountField, type AmountRules } from '@/lib/validation/typed-amount';

/** As long as the API accepts. */
export const LONGEST_REFERENCE = 200;
export const LONGEST_NOTES = 1000;

interface PaymentRules {
  atMost: AmountRules['atMost'];
  /** `YYYY-MM-DD`, at the school. */
  today: string;
}

/** A payment as it is typed. The number of a cheque is the only trace of it outside the school. */
export const paymentSchema = ({ atMost, today }: PaymentRules) =>
  z
    .object({
      amount: amountField({ atMost }),
      method: z.enum(PAYMENT_METHODS),
      reference: z.string().trim().max(LONGEST_REFERENCE),
      paidOn: z
        .string()
        .min(1)
        .refine((day) => day <= today, say('notInFuture')),
      notes: z.string().trim().max(LONGEST_NOTES),
    })
    .refine(({ method, reference }) => method !== 'cheque' || reference !== '', {
      path: ['reference'],
      ...say('required'),
    });

export type TypedPayment = z.input<ReturnType<typeof paymentSchema>>;
export type ReadPayment = z.output<ReturnType<typeof paymentSchema>>;
