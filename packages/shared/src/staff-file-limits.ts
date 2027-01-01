/** What the staff file refuses, said by the forms before the API has to. */

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_LENGTH = 'YYYY-MM'.length;

/**
 * These three keep a slip of the finger out (2062 typed for 2026). They are not rules of law:
 * an illness of more than a year is written in several requests.
 */
export const LEAVE_EARLIEST_DAYS_BACK = 366;
export const LEAVE_LATEST_DAYS_AHEAD = 731;
export const LEAVE_LONGEST_DAYS = 366;

/** Whether a month written `2026-12` has not begun yet on a day written `2026-11-30`. */
export function isMonthToCome(period: string, today: string): boolean {
  return period > today.slice(0, MONTH_LENGTH);
}

const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Whether a leave, first and last day included, is too far from today or too long. */
export function isLeaveTooFar(firstDay: string, lastDay: string, today: string): boolean {
  return (
    daysBetween(firstDay, today) > LEAVE_EARLIEST_DAYS_BACK ||
    daysBetween(today, lastDay) > LEAVE_LATEST_DAYS_AHEAD ||
    daysBetween(firstDay, lastDay) + 1 > LEAVE_LONGEST_DAYS
  );
}
