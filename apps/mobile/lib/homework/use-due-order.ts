import { isoDateIn } from '@ecole-saas/shared';

import { useSchoolTimeZone } from '@/lib/api/school-day';
import { dueHeadings, nearestFirst, type DueGroup } from './due-groups';

interface Due {
  dueDate: string;
}

interface ListOf<T> {
  data?: { items: T[]; total: number };
}

const dueOf = ({ dueDate }: Due) => dueDate;

/**
 * A list of homework as it is read: the nearest group first, on the clock of the school, with the
 * name of each group above its first line. Everything else of the list stays as it is.
 */
export function useDueOrder<T extends Due, L>(
  list: L & ListOf<T>,
  keyOf: (line: T) => string,
): { list: L; headings: Map<string, DueGroup> } {
  const today = isoDateIn(useSchoolTimeZone());
  if (!list.data) return { list, headings: new Map() };
  const items = nearestFirst(list.data.items, dueOf, today);
  return {
    list: { ...list, data: { ...list.data, items } },
    headings: dueHeadings(items, keyOf, dueOf, today),
  };
}
