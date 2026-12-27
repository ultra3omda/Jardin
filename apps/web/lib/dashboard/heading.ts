import type { TenantType, UserRole } from '@/lib/auth/types';
import type { TextsOf } from '@/lib/i18n/texts-of';

import type { PartOfDay } from './part-of-day';

interface Person {
  role: UserRole;
  firstName: string;
}

/**
 * The title of the first screen: a greeting that follows the hour of the school. A parent of a
 * nursery opens it to know how the day of their child went: it bears the name of the child, once
 * `children` are known.
 */
export function headingOf(
  { role, firstName }: Person,
  school: TenantType | null,
  children: Pick<Person, 'firstName'>[] | undefined,
  t: TextsOf<'home'>,
  partOfDay: PartOfDay,
): string {
  if (role === 'PARENT' && school === 'KINDERGARTEN') {
    if (!children) return t('heading.today');
    const [child, ...others] = children;
    if (child && others.length > 0) return t('heading.childrenToday');
    if (child) return t('heading.childToday', { name: child.firstName });
  }
  return t(`heading.${partOfDay}`, { name: firstName });
}
