import { dayAfter } from '@/lib/api/school-day';

/** When a homework is for, in the order a family reads it: the nearest first, what is over last. */
export const DUE_GROUPS = ['today', 'tomorrow', 'thisWeek', 'later', 'past'] as const;
export type DueGroup = (typeof DUE_GROUPS)[number];

const DAYS_OF_A_WEEK = 7;

/** A week ends on Sunday, which is day 0 for JavaScript. Days are written `YYYY-MM-DD`. */
function sundayOf(day: string): string {
  const daysLeft = (DAYS_OF_A_WEEK - new Date(`${day}T00:00:00Z`).getUTCDay()) % DAYS_OF_A_WEEK;
  return dayAfter(day, daysLeft);
}

/**
 * The group of a due date, seen from today at the school: the same rule as the site. Only the day
 * counts, never the hour, so a homework is not over on the day it is due.
 */
export function dueGroupOf(dueDate: string, today: string): DueGroup {
  const day = dueDate.slice(0, today.length);
  if (day < today) return 'past';
  if (day === today) return 'today';
  if (day === dayAfter(today)) return 'tomorrow';
  return day <= sundayOf(today) ? 'thisWeek' : 'later';
}

/**
 * The lines by group, the nearest group first, whatever order the school sends them in. Inside a
 * group they keep the order they came in.
 */
export function nearestFirst<T>(
  lines: readonly T[],
  dueOf: (line: T) => string,
  today: string,
): T[] {
  return DUE_GROUPS.flatMap((group) =>
    lines.filter((line) => dueGroupOf(dueOf(line), today) === group),
  );
}

/** The group to write above each line that opens one, for lines read nearest first. */
export function dueHeadings<T>(
  lines: readonly T[],
  keyOf: (line: T) => string,
  dueOf: (line: T) => string,
  today: string,
): Map<string, DueGroup> {
  const headings = new Map<string, DueGroup>();
  lines.forEach((line, index) => {
    const group = dueGroupOf(dueOf(line), today);
    const before = lines[index - 1];
    if (!before || dueGroupOf(dueOf(before), today) !== group) headings.set(keyOf(line), group);
  });
  return headings;
}
