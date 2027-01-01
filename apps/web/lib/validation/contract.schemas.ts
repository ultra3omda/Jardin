import {
  changedFields,
  CONTRACT_END_REASONS,
  FIXED_TERM_REASONS,
  lastDayOfContract,
  needsWeeklyHours,
  PAY_BASES,
  trialProblem,
} from '@ecole-saas/shared';
import { z } from 'zod';

import type { ContractChanges, ContractInput, EmploymentContract } from '@/lib/api/hr';

import { amount, MAX_TEXT, type Problems } from './hr.schemas';
import { say } from './say';

// The contracts of the staff, with what the law asks of them.

const MAX_WEEKLY_HOURS = 80;
export const FIXED_TERM = 'CDD';

/** A choice that may not be made yet: the empty line of a list. */
const choiceOf = <T extends string>(values: readonly [T, ...T[]]) =>
  z.union([z.enum(values), z.literal('')]);

const contractFields = (t: Problems) =>
  z.object({
    userId: z.string().min(1),
    type: z.enum(['CDI', 'CDD', 'VACATAIRE', 'TEMPS_PARTIEL']),
    payBasis: z.enum(PAY_BASES),
    baseSalary: amount(t),
    startDate: z.string().min(1),
    endDate: z.string(),
    fixedTermReason: choiceOf(FIXED_TERM_REASONS),
    trialEndDate: z.string(),
    trialRenewedUntil: z.string(),
    weeklyHours: z.number().int().min(1).max(MAX_WEEKLY_HOURS).nullable(),
    /** Only in a contract that was ended. */
    endedOn: z.string(),
    endReason: choiceOf(CONTRACT_END_REASONS),
    notes: z.string().trim().max(MAX_TEXT),
  });
export type ContractValues = z.infer<ReturnType<typeof contractFields>>;

interface ContractRules {
  /** The contract before its correction: only what changes is held to the rules. */
  before?: ContractValues;
  /** The sentence of a refusal of the API, from its code. */
  refusal: (code: string) => string;
}

export const contractSchema = (t: Problems, { before, refusal }: ContractRules) =>
  contractFields(t)
    .refine(({ startDate, endDate }) => !endDate || endDate >= startDate, {
      path: ['endDate'],
      ...say('endBeforeStart'),
    })
    .superRefine((typed, context) => {
      const values = withoutHidden(typed);
      const hasMoved = (...fields: (keyof ContractValues)[]) =>
        !before || fields.some((field) => before[field] !== values[field]);
      const refuse = (field: keyof ContractValues, message: string) =>
        context.addIssue({ code: 'custom', path: [field], message });

      const { type, startDate, endDate, endedOn } = values;
      const isFixedTerm = type === FIXED_TERM;
      if (isFixedTerm && !endDate && hasMoved('type', 'endDate')) {
        refuse('endDate', t('fixedTermEnd'));
      }
      if (isFixedTerm && !values.fixedTermReason && hasMoved('type', 'fixedTermReason')) {
        refuse('fixedTermReason', refusal('FIXED_TERM_NEEDS_REASON'));
      }
      const lacksHours = needsWeeklyHours(values) && values.weeklyHours === null;
      if (lacksHours && hasMoved('type', 'payBasis', 'weeklyHours')) {
        refuse('weeklyHours', refusal('CONTRACT_NEEDS_HOURS'));
      }
      const problem = startDate ? trialProblem(values) : null;
      if (problem && hasMoved('type', 'startDate', 'trialEndDate', 'trialRenewedUntil')) {
        refuse(problem.field, refusal(problem.code));
      }
      const isOutside = endedOn < startDate || (endDate && endedOn > endDate);
      if (endedOn && isOutside && hasMoved('startDate', 'endDate', 'endedOn')) {
        refuse('endedOn', t('lastDay'));
      }
    });

/** What the form no longer shows is not kept: a fixed term has no trial period. */
function withoutHidden(values: ContractValues): ContractValues {
  const isFixedTerm = values.type === FIXED_TERM;
  const trialEndDate = isFixedTerm ? '' : values.trialEndDate;
  return {
    ...values,
    fixedTermReason: isFixedTerm ? values.fixedTermReason : '',
    trialEndDate,
    trialRenewedUntil: trialEndDate ? values.trialRenewedUntil : '',
    endReason: values.endedOn ? values.endReason : '',
  };
}

const dayOf = (day: string | null): string => day?.slice(0, 'YYYY-MM-DD'.length) ?? '';

/** The fields of the form for a contract. */
export function contractValues(contract: EmploymentContract): ContractValues {
  return {
    userId: contract.userId,
    type: contract.type,
    payBasis: contract.payBasis,
    baseSalary: Number(contract.baseSalary),
    startDate: dayOf(contract.startDate),
    endDate: dayOf(contract.endDate),
    fixedTermReason: contract.fixedTermReason ?? '',
    trialEndDate: dayOf(contract.trialEndDate),
    trialRenewedUntil: dayOf(contract.trialRenewedUntil),
    weeklyHours: contract.weeklyHours,
    endedOn: dayOf(contract.endedOn),
    endReason: contract.endReason ?? '',
    notes: contract.notes ?? '',
  };
}

export function contractInput(values: ContractValues): ContractInput {
  const { endedOn: _endedOn, endReason: _endReason, ...terms } = withoutHidden(values);
  return {
    ...terms,
    endDate: terms.endDate || null,
    fixedTermReason: terms.fixedTermReason || null,
    trialEndDate: terms.trialEndDate || null,
    trialRenewedUntil: terms.trialRenewedUntil || null,
    notes: terms.notes || null,
  };
}

/** What was changed in a contract: an end or hours that were cleared are sent empty. */
export function contractChanges(
  contract: EmploymentContract,
  typed: ContractValues,
): ContractChanges {
  const values = withoutHidden(typed);
  const changed = changedFields(contractValues(contract), values);
  // Not `||`: a salary of zero is a salary.
  return Object.fromEntries(
    changed.map((field) => [field, values[field] === '' ? null : values[field]]),
  );
}

type Term = Pick<EmploymentContract, 'startDate' | 'endDate' | 'endedOn'>;

/** The last day of a contract, and why it is. */
export const contractEndSchema = (t: Problems, { startDate, endDate }: Term) =>
  z.object({
    endedOn: z
      .string()
      .min(1)
      .refine(
        (day) => !day || (day >= dayOf(startDate) && (!endDate || day <= dayOf(endDate))),
        t('lastDay'),
      ),
    endReason: choiceOf(CONTRACT_END_REASONS).refine((reason) => Boolean(reason), t('endReason')),
  });
export type ContractEndValues = z.infer<ReturnType<typeof contractEndSchema>>;

/** A new salary, from a day of the contract that is not its first one. */
export const salaryChangeSchema = (t: Problems, contract: Term) => {
  const lastDay = lastDayOfContract(contract);
  return z.object({
    baseSalary: amount(t),
    effectiveOn: z
      .string()
      .min(1)
      .refine(
        (day) => !day || (day > dayOf(contract.startDate) && (!lastDay || day <= lastDay)),
        t('salaryDay'),
      ),
  });
};
export type SalaryChangeValues = z.infer<ReturnType<typeof salaryChangeSchema>>;
