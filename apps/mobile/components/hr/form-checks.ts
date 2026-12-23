import { parseDecimal, sanitizeDecimal } from '@klasso/ui-mobile';
import { isCalendarDay } from '@/lib/api/school-day';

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
  if (decimals.length > DECIMALS_OF_THE_DINAR) return 'Un montant a trois décimales au plus.';
  return amount > LARGEST_AMOUNT ? 'Ce montant est trop grand.' : undefined;
}

export function dayProblem(text: string): Problem {
  return isCalendarDay(text) ? undefined : 'Écrivez la date ainsi : 2026-10-15';
}

export function lastDayProblem(first: string, last: string): Problem {
  const isBefore = isCalendarDay(first) && last < first;
  return (
    dayProblem(last) ??
    (isBefore ? 'La date de fin ne peut pas être avant la date de début.' : undefined)
  );
}

/** The whole number that is being typed, in the digits of any keyboard. */
export function wholeNumber(text: string): string {
  return sanitizeDecimal(text).replace(/\..*$/, '');
}

export function hasProblem(problems: Record<string, Problem>): boolean {
  return Object.values(problems).some(Boolean);
}
