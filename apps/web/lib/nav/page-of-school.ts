import type { UserRole } from '@/lib/auth/types';

import { currentPage } from './current-page';
import { schoolMenu } from './school-menu';

/**
 * Whether a nursery has no use for a page: the menu of a primary school leads the same person
 * there, and the one of a nursery does not. So it is for marks, report cards, homework, incidents,
 * subjects and terms, and for what these pages open.
 */
export function isForPrimaryOnly(role: UserRole, pathname: string): boolean {
  const entry = currentPage(schoolMenu(role, 'PRIMARY_SCHOOL'), pathname)?.item.href;
  if (!entry) return false;
  const ofNursery = schoolMenu(role, 'KINDERGARTEN').flatMap(({ items }) => items);
  return !ofNursery.some(({ href }) => href === entry);
}
