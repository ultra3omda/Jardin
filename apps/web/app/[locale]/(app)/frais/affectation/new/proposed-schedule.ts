import type { FeeRecurrence, FeeType } from '@/lib/api/fees';

/** Fees are due on the 5th, as the API reckons too. */
const DUE_DAY = 5;
const FIRST_MONTH_OF_SCHOOL = 9;
const LAST_MONTH_OF_SCHOOL = 6;
const MONTHS_IN_A_YEAR = 12;
const MONTHS_IN_A_TERM = 3;
const TERMS_IN_A_YEAR = 3;

/** The most instalments a fee may have: they all fall within a year. */
export const MOST_INSTALMENTS: Record<FeeRecurrence, number> = {
  ONCE: MONTHS_IN_A_YEAR,
  MONTHLY: MONTHS_IN_A_YEAR,
  TERM: MONTHS_IN_A_YEAR / MONTHS_IN_A_TERM,
  YEARLY: MONTHS_IN_A_YEAR,
};

export interface ProposedSchedule {
  /** `YYYY-MM-DD`. */
  firstDueDate: string;
  installments: number;
}

/** `month` from 1; the thirteenth is January of the next year. */
const dueDateIn = (year: number, month: number): string =>
  new Date(Date.UTC(year, month - 1, DUE_DAY)).toISOString().slice(0, 'YYYY-MM-DD'.length);

/**
 * When a fee begins and how many times it is due, unless the direction decides otherwise: from
 * the next 5th of the month, or from September for a year that has not begun, until June.
 */
export function proposedSchedule(
  { recurrence, schoolYear }: Pick<FeeType, 'recurrence' | 'schoolYear'>,
  today: string,
): ProposedSchedule {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number];
  const [firstYear, lastYear] = schoolYear.split('-').map(Number) as [number, number];
  const next = dueDateIn(year, day > DUE_DAY ? month + 1 : month);
  const september = dueDateIn(firstYear, FIRST_MONTH_OF_SCHOOL);
  const firstDueDate = next > september ? next : september;

  const [dueYear, dueMonth] = firstDueDate.split('-').map(Number) as [number, number];
  const monthsLeft = (lastYear - dueYear) * MONTHS_IN_A_YEAR + LAST_MONTH_OF_SCHOOL - dueMonth + 1;
  const termsLeft = Math.min(TERMS_IN_A_YEAR, Math.ceil(monthsLeft / MONTHS_IN_A_TERM));
  const left: Partial<Record<FeeRecurrence, number>> = { MONTHLY: monthsLeft, TERM: termsLeft };
  return { firstDueDate, installments: Math.max(1, left[recurrence] ?? 1) };
}
