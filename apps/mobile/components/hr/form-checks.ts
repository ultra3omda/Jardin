import { isLeaveTooFar, isMonthToCome, lastDayOfContract } from '@ecole-saas/shared';

import { sanitizeDecimal } from '@klasso/ui-mobile';
import type { EmploymentContract } from '@/lib/api/hr';
import { refusalText } from '@/lib/api/refusal-text';
import { isCalendarDay } from '@/lib/api/school-day';
import { isTooPrecise, readAmount } from '@/lib/billing/millimes';
import i18n from '@/lib/i18n';

/** What the forms of the staff file check before anything is sent: the same as the API. */

const LARGEST_AMOUNT = 9_999_999;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** `undefined` when nothing is wrong, like the `error` of a field. */
export type Problem = string | undefined;

/** The sentence of the school, said before anything is sent. */
export const refusal = (code: string): string => refusalText(400, code, {});

/** `missing` is said when nothing that reads as an amount was typed. */
export function amountProblem(text: string, missing: string): Problem {
  if (isTooPrecise(text)) return i18n.t('fields.threeDecimals');
  const amount = readAmount(text);
  if (amount === null) return missing;
  return amount > LARGEST_AMOUNT ? i18n.t('hr.problems.tooLarge') : undefined;
}

export function dayProblem(text: string): Problem {
  return isCalendarDay(text) ? undefined : i18n.t('fields.writeDate');
}

export function lastDayProblem(first: string, last: string): Problem {
  const isBefore = isCalendarDay(first) && last < first;
  return dayProblem(last) ?? (isBefore ? i18n.t('hr.problems.endBeforeStart') : undefined);
}

/** Whether it is a month: `2026-12`. */
export const isMonth = (text: string): boolean => MONTH.test(text);

/** A payslip is made once its month has begun. */
export function monthProblem(month: string, today: string): Problem {
  if (!isMonth(month)) return i18n.t('hr.problems.month');
  return isMonthToCome(month, today) ? refusal('PAYSLIP_MONTH_TO_COME') : undefined;
}

/** The end of a leave, when both days make one that is plausible. */
export function leaveEndProblem(first: string, last: string, today: string): Problem {
  const problem = lastDayProblem(first, last);
  if (problem || !isCalendarDay(first)) return problem;
  return isLeaveTooFar(first, last, today) ? refusal('LEAVE_DAYS_TOO_FAR') : undefined;
}

/** The end of a contract, which only one for a fixed term has to give. */
export function endProblem(
  first: string,
  last: string,
  { isNeeded }: { isNeeded: boolean },
): Problem {
  if (last) return lastDayProblem(first, last);
  return isNeeded ? refusal('FIXED_TERM_NEEDS_END') : undefined;
}

/** The last day of a contract: one of its days. */
export function endedOnProblem(
  day: string,
  { startDate, endDate }: { startDate: string; endDate?: string | null },
): Problem {
  const isInside = day >= startDate.slice(0, 10) && (!endDate || day <= endDate.slice(0, 10));
  return dayProblem(day) ?? (isInside ? undefined : i18n.t('hr.problems.lastDay'));
}

/** The first day of a new salary: of the contract, and not its first one. */
export function salaryDayProblem(
  day: string,
  contract: Pick<EmploymentContract, 'startDate' | 'endDate' | 'endedOn'>,
): Problem {
  const lastDay = lastDayOfContract(contract);
  const isInside = day > contract.startDate.slice(0, 10) && (!lastDay || day <= lastDay);
  return dayProblem(day) ?? (isInside ? undefined : refusal('SALARY_DAY_OUTSIDE_CONTRACT'));
}

/** The whole number that is being typed, in the digits of any keyboard. */
export function wholeNumber(text: string): string {
  return sanitizeDecimal(text).replace(/\..*$/, '');
}

export function hasProblem(problems: Record<string, Problem>): boolean {
  return Object.values(problems).some(Boolean);
}
