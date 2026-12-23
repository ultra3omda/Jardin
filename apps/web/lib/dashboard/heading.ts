import type { TenantType, UserRole } from '@/lib/auth/types';

interface Person {
  role: UserRole;
  firstName: string;
}

/**
 * The title of the first screen. A parent of a nursery opens it to know how the day of their
 * child went: it bears the name of the child, once `children` are known.
 */
export function headingOf(
  { role, firstName }: Person,
  school: TenantType | null,
  children: Pick<Person, 'firstName'>[] | undefined,
): string {
  if (role === 'SCHOOL_ADMIN') return 'Tableau de bord';
  if (role === 'PARENT' && school === 'KINDERGARTEN') {
    if (!children) return 'Aujourd’hui';
    const [child, ...others] = children;
    if (child)
      return others.length > 0 ? 'Vos enfants aujourd’hui' : `${child.firstName} aujourd’hui`;
  }
  return `Bonjour, ${firstName}.`;
}
