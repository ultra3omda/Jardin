import { changedFields } from '@ecole-saas/shared';
import { z } from 'zod';

import type { ContractChanges, ContractInput, EmploymentContract } from '@/lib/api/hr';

const MAX_AMOUNT = 9_999_999;
const MILLIME = 0.001;
const MAX_TEXT = 2000;
const END_BEFORE_START = 'La date de fin ne peut pas être avant la date de début.';
const NOT_A_NUMBER = 'Écrivez un nombre, par exemple 1450,750.';

const amount = (missing: string) =>
  z
    .number({
      // The field gives `NaN` for a text that does not read as a number.
      errorMap: (_, { data }) => ({ message: Number.isNaN(data) ? NOT_A_NUMBER : missing }),
    })
    .min(0, 'Un montant ne peut pas être négatif.')
    .max(MAX_AMOUNT, 'Ce montant est trop grand.')
    .multipleOf(MILLIME, 'Un montant a trois décimales au plus.');

const employee = z.string().min(1, 'Choisissez un employé.');
const startDay = z.string().min(1, 'Choisissez la date de début.');

// ─── Contracts ───────────────────────────────────────────────────────────────
const WHOLE_HOURS = 'Un nombre entier d’heures.';
const HOURS_RANGE = 'Entre 1 et 80 heures.';

export const contractSchema = z
  .object({
    userId: employee,
    type: z.enum(['CDI', 'CDD', 'VACATAIRE', 'TEMPS_PARTIEL']),
    baseSalary: amount('Indiquez le salaire de base.'),
    startDate: startDay,
    endDate: z.string(),
    weeklyHours: z
      .number({ invalid_type_error: WHOLE_HOURS })
      .int(WHOLE_HOURS)
      .min(1, HOURS_RANGE)
      .max(80, HOURS_RANGE)
      .nullable(),
  })
  .refine(({ startDate, endDate }) => !endDate || endDate >= startDate, {
    path: ['endDate'],
    message: END_BEFORE_START,
  });
export type ContractValues = z.infer<typeof contractSchema>;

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
    startDate: startDay,
    endDate: z.string().min(1, 'Choisissez la date de fin.'),
    reason: z.string().trim().max(MAX_TEXT, `${MAX_TEXT} caractères au plus.`),
  })
  .refine(({ startDate, endDate }) => !startDate || !endDate || endDate >= startDate, {
    path: ['endDate'],
    message: END_BEFORE_START,
  });
export type LeaveValues = z.infer<typeof leaveSchema>;

// ─── Payslips ────────────────────────────────────────────────────────────────
/** A month as it is typed and sent: `2026-12`. */
export const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

export const newPayslipSchema = z.object({
  period: z.string().regex(PERIOD, 'Indiquez le mois, par exemple 2026-12.'),
  userId: employee,
});
export type NewPayslipValues = z.infer<typeof newPayslipSchema>;

const MAX_LABEL = 160;

export const payslipLineSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Donnez un libellé à cette ligne.')
    .max(MAX_LABEL, `${MAX_LABEL} caractères au plus.`),
  kind: z.enum(['EARNING', 'DEDUCTION']),
  amount: amount('Indiquez le montant.'),
});
export type PayslipLineValues = z.infer<typeof payslipLineSchema>;

// ─── Reasons ─────────────────────────────────────────────────────────────────
/** A reason that the employee will read. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(1, 'Donnez le motif.').max(500, '500 caractères au plus.'),
});
export type ReasonValues = z.infer<typeof reasonSchema>;
