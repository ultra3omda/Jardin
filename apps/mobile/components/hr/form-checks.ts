import { parseDecimal, sanitizeDecimal } from '@klasso/ui-mobile';
import { isCalendarDay } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';

/** What the forms of the staff file check before anything is sent: the same as the API. */

const LARGEST_AMOUNT = 9_999_999;
const DECIMALS_OF_THE_DINAR = 3;

/** `undefined` when nothing is wrong, like the `error` of a field. */
type Problem = string | undefined;

/** `missing` is said when nothing that reads as an amount was typed. */
export function amountProblem(text: string, missing: string): Problem {
  const amount = parseDecimal(text);
  if (amount === null) return missing;
  const [, decimals = ''] = text.split('.');
  if (decimals.length > DECIMALS_OF_THE_DINAR) return i18n.t('hr.problems.threeDecimals');
  return amount > LARGEST_AMOUNT ? i18n.t('hr.problems.tooLarge') : undefined;
}

export function dayProblem(text: string): Problem {
  return isCalendarDay(text) ? undefined : i18n.t('fields.writeDate');
}

export function lastDayProblem(first: string, last: string): Problem {
  const isBefore = isCalendarDay(first) && last < first;
  return dayProblem(last) ?? (isBefore ? i18n.t('hr.problems.endBeforeStart') : undefined);
}

/** The whole number that is being typed, in the digits of any keyboard. */
export function wholeNumber(text: string): string {
  return sanitizeDecimal(text).replace(/\..*$/, '');
}

export function hasProblem(problems: Record<string, Problem>): boolean {
  return Object.values(problems).some(Boolean);
}
