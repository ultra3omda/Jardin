import { dayAfter } from '@/lib/api/school-day';

/** When a homework is for, as a family plans its evenings (pages/notes-bulletins.md). */
export type DueGroup = 'past' | 'today' | 'tomorrow' | 'thisWeek' | 'later';

const DAYS_OF_A_WEEK = 7;

/** The group of a day, seen from today at the school. Both are written `YYYY-MM-DD`. */
export function dueGroupOf(dueDate: string, today: string): DueGroup {
  const day = dueDate.slice(0, today.length);
  if (day < today) return 'past';
  if (day === today) return 'today';
  if (day === dayAfter(today)) return 'tomorrow';
  return day < dayAfter(today, DAYS_OF_A_WEEK) ? 'thisWeek' : 'later';
}

/**
 * The group to write above each line that opens one. The lines keep the order the school gave
 * them: a group is named again if it comes back further down.
 */
export function dueHeadings<T>(
  lines: T[],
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
