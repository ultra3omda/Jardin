import { isLeaveTooFar, isMonthToCome } from '@ecole-saas/shared';
import { z } from 'zod';

import type { TextsOf } from '@/lib/i18n/texts-of';

import { say } from './say';

/** What only the staff file has to explain. The forms give it to their schema. */
export type Problems = TextsOf<'hr.problems'>;

const MAX_AMOUNT = 9_999_999;
const MILLIME = 0.001;
export const MAX_TEXT = 2000;

export const amount = (t: Problems) =>
  z.number().min(0).max(MAX_AMOUNT).multipleOf(MILLIME, t('threeDecimals'));

// ─── Leave ───────────────────────────────────────────────────────────────────
/** The choice of the person who is signed in, in the list of those a leave can be for. */
export const ONESELF = 'oneself';

interface LeaveRules {
  /** The direction says whom it is for: left out, the leave would be its own. */
  asksWhom: boolean;
  today: string;
}

export const leaveSchema = (t: Problems, { asksWhom, today }: LeaveRules) =>
  z
    .object({
      /** Whom it is for; empty for an employee, who asks for themselves. */
      userId: asksWhom ? z.string().min(1) : z.string(),
      type: z.enum(['PAID', 'SICK', 'UNPAID', 'OTHER']),
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      reason: z.string().trim().max(MAX_TEXT),
    })
    .refine(({ startDate, endDate }) => !startDate || !endDate || endDate >= startDate, {
      path: ['endDate'],
      ...say('endBeforeStart'),
    })
    .refine(
      ({ startDate, endDate }) =>
        !startDate || endDate < startDate || !isLeaveTooFar(startDate, endDate, today),
      { path: ['endDate'], message: t('daysTooFar') },
    );
export type LeaveValues = z.infer<ReturnType<typeof leaveSchema>>;

// ─── Payslips ────────────────────────────────────────────────────────────────
/** A month as it is typed and sent: `2026-12`. */
export const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

export const newPayslipSchema = (t: Problems, today: string) =>
  z.object({
    period: z
      .string()
      .regex(PERIOD, t('month'))
      .refine((period) => !isMonthToCome(period, today), t('monthToCome')),
    userId: z.string().min(1),
  });
export type NewPayslipValues = z.infer<ReturnType<typeof newPayslipSchema>>;

const MAX_LABEL = 160;

export const payslipLineSchema = (t: Problems) =>
  z.object({
    label: z.string().trim().min(1).max(MAX_LABEL),
    kind: z.enum(['EARNING', 'DEDUCTION']),
    amount: amount(t),
  });
export type PayslipLineValues = z.infer<ReturnType<typeof payslipLineSchema>>;

// ─── Reasons ─────────────────────────────────────────────────────────────────
const MAX_REASON = 500;

/** A reason that the employee will read. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(1).max(MAX_REASON),
});
export type ReasonValues = z.infer<typeof reasonSchema>;
