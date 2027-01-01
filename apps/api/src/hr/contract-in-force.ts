import { isoDateIn } from '@ecole-saas/shared';
import type { EmploymentContract } from '@prisma/client';

type Term = Pick<
  EmploymentContract,
  'id' | 'status' | 'startDate' | 'endDate' | 'createdAt' | 'updatedAt'
>;

const DAY_LENGTH = 'YYYY-MM-DD'.length;

/** The first and the last day of a month written `2026-12`. */
export function daysOfMonth(period: string): { first: string; last: string } {
  const first = `${period}-01`;
  const next = new Date(`${first}T00:00:00.000Z`);
  next.setUTCMonth(next.getUTCMonth() + 1, 0);
  return { first, last: next.toISOString().slice(0, DAY_LENGTH) };
}

/** The last day a contract runs; none for one without an end. */
export function lastDayOf(
  contract: Pick<Term, 'status' | 'endDate' | 'updatedAt'>,
  timeZone: string,
): string | undefined {
  const ends = contract.endDate ? [contract.endDate] : [];
  // Ending a contract used to keep the later end it was signed for: it stopped, at the latest,
  // the last time it was written.
  if (contract.status === 'ENDED') ends.push(contract.updatedAt);
  return ends.map((end) => isoDateIn(timeZone, end)).sort()[0];
}

/**
 * The contract a month is paid from: one that runs at least one day of it, ended since or not.
 * When two do, the one that started last, which replaced the other: written last, if they
 * started the same day. There is no pro rata: `partialMonthOf` says when one is missing.
 */
export function contractForMonth<T extends Term>(
  contracts: readonly T[],
  period: string,
  timeZone: string,
): T | undefined {
  const { first, last } = daysOfMonth(period);
  return contracts
    .filter((contract) => {
      const end = lastDayOf(contract, timeZone);
      return isoDateIn(timeZone, contract.startDate) <= last && (!end || end >= first);
    })
    .sort(
      (a, b) =>
        b.startDate.getTime() - a.startDate.getTime() ||
        b.createdAt.getTime() - a.createdAt.getTime() ||
        b.id.localeCompare(a.id),
    )[0];
}

/** The days of a month that a contract covers. */
export function daysCovered(
  contract: Pick<Term, 'status' | 'startDate' | 'endDate' | 'updatedAt'>,
  period: string,
  timeZone: string,
): { firstDay: string; lastDay: string } {
  const { first, last } = daysOfMonth(period);
  const start = isoDateIn(timeZone, contract.startDate);
  const end = lastDayOf(contract, timeZone) ?? last;
  return { firstDay: start > first ? start : first, lastDay: end < last ? end : last };
}

/** The same, when it does not cover them all. */
export function partialMonthOf(
  contract: Term,
  period: string,
  timeZone: string,
): { firstDay: string; lastDay: string } | null {
  const { first, last } = daysOfMonth(period);
  const covered = daysCovered(contract, period, timeZone);
  return covered.firstDay === first && covered.lastDay === last ? null : covered;
}
