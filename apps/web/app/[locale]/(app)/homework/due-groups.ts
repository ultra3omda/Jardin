/** When a homework is due, as a family reads it: from what is furthest away to what is over. */
export const DUE_GROUPS = ['later', 'thisWeek', 'tomorrow', 'today', 'past'] as const;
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
 * The same items in the same order, cut where the group changes: nothing is sorted again, so
 * what the school sends last due first stays so, and a page added later goes on where it stopped.
 */
export function inDueGroups<T extends { dueDate: string }>(
  items: readonly T[],
  today: string,
): [group: DueGroup, items: T[]][] {
  return items.reduce<[DueGroup, T[]][]>((groups, item) => {
    const group = dueGroupOf(item.dueDate, today);
    const last = groups.at(-1);
    if (last?.[0] !== group) return [...groups, [group, [item]]];
    return [...groups.slice(0, -1), [group, [...last[1], item]]];
  }, []);
}
