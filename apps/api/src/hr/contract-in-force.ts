import { isoDateIn } from '@ecole-saas/shared';
import type { EmploymentContract } from '@prisma/client';

type Term = Pick<EmploymentContract, 'status' | 'startDate' | 'endDate' | 'updatedAt'>;

const DAY_LENGTH = 'YYYY-MM-DD'.length;

/** The first and the last day of a month written `2026-12`. */
export function daysOfMonth(period: string): { first: string; last: string } {
  const first = `${period}-01`;
  const next = new Date(`${first}T00:00:00.000Z`);
  next.setUTCMonth(next.getUTCMonth() + 1, 0);
  return { first, last: next.toISOString().slice(0, DAY_LENGTH) };
}

/** The last day a contract runs; none for one without an end. */
function lastDayOf(contract: Term, timeZone: string): string | undefined {
  const ends = contract.endDate ? [contract.endDate] : [];
  // Ending a contract used to keep the later end it was signed for: it stopped, at the latest,
  // the last time it was written.
  if (contract.status === 'ENDED') ends.push(contract.updatedAt);
  return ends.map((end) => isoDateIn(timeZone, end)).sort()[0];
}

/**
 * The contract a month is paid from: one that runs at least one day of it, ended since or not.
 * When two do, the one that started last, which replaced the other. There is no pro rata.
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
    .sort((a, b) => b.startDate.getTime() - a.startDate.getTime())[0];
}
