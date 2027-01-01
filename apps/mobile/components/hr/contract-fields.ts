import {
  needsWeeklyHours,
  trialProblem,
  type ContractEndReason,
  type FixedTermReason,
  type PayBasis,
} from '@ecole-saas/shared';

import type {
  ContractChanges,
  ContractInput,
  ContractType,
  EmploymentContract,
} from '@/lib/api/hr';
import { isCalendarDay } from '@/lib/api/school-day';
import { readAmount } from '@/lib/billing/millimes';
import i18n from '@/lib/i18n';
import { typedAmount } from '@/lib/school/money';
import {
  amountProblem,
  dayProblem,
  endedOnProblem,
  endProblem,
  refusal,
  type Problem,
} from './form-checks';

/** The fields of a contract: what is typed, what is wrong with it, what is sent. */

const WEEKLY_HOURS = { min: 1, max: 80 };
const FIXED_TERM = 'CDD';

/** What is typed, before it is read as days and numbers. */
export interface ContractTexts {
  userId: string;
  type: ContractType;
  payBasis: PayBasis;
  baseSalary: string;
  startDate: string;
  endDate: string;
  fixedTermReason: FixedTermReason | '';
  trialEndDate: string;
  trialRenewedUntil: string;
  weeklyHours: string;
  /** Only in a contract that was ended. */
  endedOn: string;
  endReason: ContractEndReason | '';
  notes: string;
}

const dayOf = (day: string | null | undefined): string => day?.slice(0, 'YYYY-MM-DD'.length) ?? '';

export function textsOf(contract: EmploymentContract | null): ContractTexts {
  return {
    userId: contract?.userId ?? '',
    type: contract?.type ?? 'CDI',
    payBasis: contract?.payBasis ?? 'MONTHLY',
    baseSalary: contract ? typedAmount(Number(contract.baseSalary)) : '',
    startDate: dayOf(contract?.startDate),
    endDate: dayOf(contract?.endDate),
    fixedTermReason: contract?.fixedTermReason ?? '',
    trialEndDate: dayOf(contract?.trialEndDate),
    trialRenewedUntil: dayOf(contract?.trialRenewedUntil),
    weeklyHours: contract?.weeklyHours?.toString() ?? '',
    endedOn: dayOf(contract?.endedOn),
    endReason: contract?.endReason ?? '',
    notes: contract?.notes ?? '',
  };
}

export const isHourly = ({ payBasis }: { payBasis: PayBasis }): boolean => payBasis === 'HOURLY';

/** What is said when nothing that reads as an amount was typed. */
export const missingPay = (contract: { payBasis: PayBasis }): string =>
  i18n.t(isHourly(contract) ? 'hr.problems.hourlyRate' : 'hr.problems.baseSalary');

/** What the form no longer shows is not kept: a fixed term has no trial period. */
function withoutHidden(texts: ContractTexts): ContractTexts {
  const isFixedTerm = texts.type === FIXED_TERM;
  const trialEndDate = isFixedTerm ? '' : texts.trialEndDate;
  return {
    ...texts,
    fixedTermReason: isFixedTerm ? texts.fixedTermReason : '',
    trialEndDate,
    trialRenewedUntil: trialEndDate ? texts.trialRenewedUntil : '',
    endReason: texts.endedOn ? texts.endReason : '',
  };
}

/** What this contract has to say; one written before it was asked can be corrected without it. */
export function needsOf(texts: ContractTexts, contract: EmploymentContract | null) {
  const before = contract && textsOf(contract);
  const wasFixedTerm = before?.type === FIXED_TERM;
  const isFixedTerm = texts.type === FIXED_TERM;
  const neverHadHours =
    before?.weeklyHours === '' &&
    needsWeeklyHours(before) &&
    before.type === texts.type &&
    before.payBasis === texts.payBasis;
  return {
    isFixedTerm,
    end: isFixedTerm && !(wasFixedTerm && !before.endDate),
    reason: isFixedTerm && !(wasFixedTerm && !before.fixedTermReason),
    hours: needsWeeklyHours(texts) && !neverHadHours,
  };
}

function hoursProblem(typed: string, isNeeded: boolean): Problem {
  if (!typed) return isNeeded ? refusal('CONTRACT_NEEDS_HOURS') : undefined;
  const hours = Number(typed);
  const isOutside = hours < WEEKLY_HOURS.min || hours > WEEKLY_HOURS.max;
  return isOutside ? i18n.t('hr.problems.hours', WEEKLY_HOURS) : undefined;
}

/** What is wrong with the trial period: with its days as they are typed, then with the law. */
function trialProblems(texts: ContractTexts, contract: EmploymentContract | null) {
  const { startDate, trialEndDate, trialRenewedUntil } = texts;
  const typed = {
    trialEndDate: trialEndDate ? dayProblem(trialEndDate) : undefined,
    trialRenewedUntil: trialRenewedUntil ? dayProblem(trialRenewedUntil) : undefined,
  };
  const before = contract && textsOf(contract);
  const isAsItWas =
    before &&
    (['type', 'startDate', 'trialEndDate', 'trialRenewedUntil'] as const).every(
      (field) => before[field] === texts[field],
    );
  const isUnread = typed.trialEndDate || typed.trialRenewedUntil || !isCalendarDay(startDate);
  if (isUnread || isAsItWas) return typed;
  const problem = trialProblem(texts);
  return problem ? { ...typed, [problem.field]: refusal(problem.code) } : typed;
}

export function problemsOf(typed: ContractTexts, contract: EmploymentContract | null) {
  const texts = withoutHidden(typed);
  const { userId, baseSalary, startDate, endDate, endedOn } = texts;
  const needs = needsOf(texts, contract);
  return {
    userId: userId ? undefined : i18n.t('hr.problems.employee'),
    baseSalary: amountProblem(baseSalary, missingPay(texts)),
    startDate: dayProblem(startDate),
    endDate: endProblem(startDate, endDate, { isNeeded: needs.end }),
    fixedTermReason:
      needs.reason && !texts.fixedTermReason ? refusal('FIXED_TERM_NEEDS_REASON') : undefined,
    ...trialProblems(texts, contract),
    weeklyHours: hoursProblem(texts.weeklyHours, needs.hours),
    endedOn: endedOn ? endedOnProblem(endedOn, { startDate, endDate }) : undefined,
  };
}

type Sent = ContractInput & Pick<ContractChanges, 'endedOn' | 'endReason'>;

function sentOf(typed: ContractTexts): Sent {
  const texts = withoutHidden(typed);
  return {
    ...texts,
    // Nothing is sent while the salary does not read as an amount.
    baseSalary: readAmount(texts.baseSalary) ?? 0,
    endDate: texts.endDate || null,
    fixedTermReason: texts.fixedTermReason || null,
    trialEndDate: texts.trialEndDate || null,
    trialRenewedUntil: texts.trialRenewedUntil || null,
    weeklyHours: texts.weeklyHours ? Number(texts.weeklyHours) : null,
    endedOn: texts.endedOn || null,
    endReason: texts.endReason || null,
    notes: texts.notes.trim() || null,
  };
}

/** A new contract has not ended: nothing is said of it. */
export function inputOf(texts: ContractTexts): ContractInput {
  const { endedOn: _endedOn, endReason: _endReason, ...input } = sentOf(texts);
  return input;
}

/** Only what was corrected: the rest may have been changed by somebody else meanwhile. */
export function changesOf(contract: EmploymentContract, texts: ContractTexts): ContractChanges {
  const [before, after] = [sentOf(textsOf(contract)), sentOf(texts)];
  const fields = Object.keys(after) as (keyof Sent)[];
  return Object.fromEntries(
    fields.filter((field) => after[field] !== before[field]).map((field) => [field, after[field]]),
  );
}
