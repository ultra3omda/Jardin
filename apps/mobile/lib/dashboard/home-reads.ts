import type { Query, QueryKey } from '@tanstack/react-query';

import { ADMIN_AUDIT_KEY, ADMIN_OVERVIEW_KEY } from '@/lib/api/admin';
import { CLASSES_KEYS } from '@/lib/api/classes';
import { ORGANIZATIONS_KEY } from '@/lib/api/commercial';
import { EVALUATIONS_KEYS } from '@/lib/api/evaluations';
import { JOURNAL_KEY } from '@/lib/api/journal';
import { PARENT_KEYS } from '@/lib/api/parent';

/** What the first screen of each role shows, by where it is kept. */
const HOME_KEYS: QueryKey[] = [
  ['dashboard'],
  PARENT_KEYS.children,
  JOURNAL_KEY,
  CLASSES_KEYS.myClasses(),
  EVALUATIONS_KEYS.myGrades().slice(0, 2),
  ORGANIZATIONS_KEY,
  ADMIN_OVERVIEW_KEY,
  ADMIN_AUDIT_KEY,
];

const startsWith = (queryKey: QueryKey, start: QueryKey): boolean =>
  start.every((part, index) => queryKey[index] === part);

/**
 * Whether the first screen reads this: what it reads again when it is pulled down. Never what
 * fills a form (`meta.fillsForm`): reading it again could replace what somebody is typing on
 * another screen. The registers of a teacher's classes are read again by the part that shows
 * them, which knows which they are (`useHomeRead`).
 */
export function isReadByHome({ queryKey, meta }: Pick<Query, 'queryKey' | 'meta'>): boolean {
  return !meta?.fillsForm && HOME_KEYS.some((start) => startsWith(queryKey, start));
}
