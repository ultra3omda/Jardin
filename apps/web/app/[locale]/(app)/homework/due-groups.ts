/** When a homework is due, as a family reads it: the nearest first, what is over last. */
export const DUE_GROUPS = ['today', 'tomorrow', 'thisWeek', 'later', 'past'] as const;
export type DueGroup = (typeof DUE_GROUPS)[number];

const DAY_MS = 86_400_000;
const DAYS_IN_WEEK = 7;

/** Both are days of the calendar (`2026-10-22`): no clock moves them. */
const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** A week ends on Sunday, which is day 0 for JavaScript. */
const daysUntilSunday = (day: string): number =>
  (DAYS_IN_WEEK - new Date(day).getUTCDay()) % DAYS_IN_WEEK;

/** Where a due date stands, seen from the day it is at the school. */
export function dueGroupOf(dueDate: string, today: string): DueGroup {
  const days = daysBetween(today, dueDate.slice(0, today.length));
  if (days < 0) return 'past';
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return days <= daysUntilSunday(today) ? 'thisWeek' : 'later';
}

/**
 * The items under when they are due, the groups in the order of `DUE_GROUPS` whatever order the
 * school sends them in. Inside a group nothing is sorted again: a page added later goes on where
 * the one before stopped. A group without homework is left out.
 */
export function inDueGroups<T extends { dueDate: string }>(
  items: readonly T[],
  today: string,
): [group: DueGroup, items: T[]][] {
  return DUE_GROUPS.map((group): [DueGroup, T[]] => [
    group,
    items.filter(({ dueDate }) => dueGroupOf(dueDate, today) === group),
  ]).filter(([, ofGroup]) => ofGroup.length > 0);
}
