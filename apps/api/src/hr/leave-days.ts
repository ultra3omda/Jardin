import { ANNUAL_LEAVE_ALLOWANCE_DAYS } from '@ecole-saas/shared';
import type { LeaveRequest } from '@prisma/client';

type Days = Pick<LeaveRequest, 'startDate' | 'endDate'>;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Inclusive calendar-day count between two dates (MVP — no weekend/holiday logic). */
export function computeLeaveDays(start: Date, end: Date): number {
  const startUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Math.floor((endUtc - startUtc) / MS_PER_DAY) + 1;
}

/** The same days, each in one leave only: two that were accepted before could share some. */
function withoutSharedDays(leaves: readonly Days[]): Days[] {
  const inOrder = [...leaves].sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  const merged: Days[] = [];
  for (const { startDate, endDate } of inOrder) {
    const last = merged.at(-1);
    if (!last || startDate > last.endDate) merged.push({ startDate, endDate });
    else if (endDate > last.endDate) last.endDate = endDate;
  }
  return merged;
}

/** The days of a leave that fall in a year: over New Year, it counts for a part in each. */
function daysIn(year: number, { startDate, endDate }: Days): number {
  const [first, last] = [new Date(Date.UTC(year, 0, 1)), new Date(Date.UTC(year, 11, 31))];
  const [from, to] = [startDate > first ? startDate : first, endDate < last ? endDate : last];
  return Math.max(0, computeLeaveDays(from, to));
}

/** Remaining paid-leave balance of a year = allowance − approved PAID days that fall in it. */
export function computeBalance(
  approvedPaid: readonly Days[],
  year: number,
  allowanceDays: number = ANNUAL_LEAVE_ALLOWANCE_DAYS,
): { takenDays: number; remainingDays: number } {
  const takenDays = withoutSharedDays(approvedPaid).reduce(
    (sum, leave) => sum + daysIn(year, leave),
    0,
  );
  return { takenDays, remainingDays: allowanceDays - takenDays };
}
