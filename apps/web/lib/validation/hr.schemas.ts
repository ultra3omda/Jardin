import { changedFields } from '@ecole-saas/shared';
import { z } from 'zod';

import type { ContractChanges, ContractInput, EmploymentContract } from '@/lib/api/hr';
import type { TextsOf } from '@/lib/i18n/texts-of';

import { say } from './say';

/** What only the staff file has to explain. The forms give it to their schema. */
type Problems = TextsOf<'hr.problems'>;

const MAX_AMOUNT = 9_999_999;
const MILLIME = 0.001;
const MAX_TEXT = 2000;

const amount = (t: Problems) =>
  z.number().min(0).max(MAX_AMOUNT).multipleOf(MILLIME, t('threeDecimals'));

// ─── Contracts ───────────────────────────────────────────────────────────────
const MAX_WEEKLY_HOURS = 80;

export const contractSchema = (t: Problems) =>
  z
    .object({
      userId: z.string().min(1),
      type: z.enum(['CDI', 'CDD', 'VACATAIRE', 'TEMPS_PARTIEL']),
      baseSalary: amount(t),
      startDate: z.string().min(1),
      endDate: z.string(),
      weeklyHours: z.number().int().min(1).max(MAX_WEEKLY_HOURS).nullable(),
    })
    .refine(({ startDate, endDate }) => !endDate || endDate >= startDate, {
      path: ['endDate'],
      ...say('endBeforeStart'),
    });
export type ContractValues = z.infer<ReturnType<typeof contractSchema>>;

/** The fields of the form for a contract. */
export function contractValues(contract: EmploymentContract): ContractValues {
  return {
    userId: contract.userId,
    type: contract.type,
    baseSalary: Number(contract.baseSalary),
    startDate: contract.startDate.slice(0, 10),
    endDate: contract.endDate?.slice(0, 10) ?? '',
    weeklyHours: contract.weeklyHours,
  };
}

export function contractInput({ endDate, ...rest }: ContractValues): ContractInput {
  return { ...rest, endDate: endDate || null };
}

/** What was changed in a contract: an end or hours that were cleared are sent empty. */
export function contractChanges(
  contract: EmploymentContract,
  values: ContractValues,
): ContractChanges {
  const changed = changedFields(contractValues(contract), values);
  // Not `||`: a salary of zero is a salary.
  return Object.fromEntries(
    changed.map((field) => [field, values[field] === '' ? null : values[field]]),
  );
}

// ─── Leave ───────────────────────────────────────────────────────────────────
export const leaveSchema = z
  .object({
    /** Whom it is for; empty for oneself. */
    userId: z.string(),
    type: z.enum(['PAID', 'SICK', 'UNPAID', 'OTHER']),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    reason: z.string().trim().max(MAX_TEXT),
  })
  .refine(({ startDate, endDate }) => !startDate || !endDate || endDate >= startDate, {
    path: ['endDate'],
    ...say('endBeforeStart'),
  });
export type LeaveValues = z.infer<typeof leaveSchema>;

// ─── Payslips ────────────────────────────────────────────────────────────────
/** A month as it is typed and sent: `2026-12`. */
export const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

export const newPayslipSchema = (t: Problems) =>
  z.object({
    period: z.string().regex(PERIOD, t('month')),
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
