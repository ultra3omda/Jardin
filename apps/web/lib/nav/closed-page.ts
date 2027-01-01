import type { TenantType, UserRole } from '@/lib/auth/types';

import { isItemActive } from './active';
import { currentPage } from './current-page';
import { menuOf } from './menu';
import type { MenuPage } from './menu-parts';

/** Why a page is not for the person who asked for it. */
export type ClosedPage =
  /** It is a page of a school, and they have none. */
  | { why: 'noSchool' }
  /** It is made for primary schools, and theirs is a nursery. */
  | { why: 'primarySchools' }
  /** It is made for others, whose menu leads there. */
  | { why: 'others'; name: MenuPage['name']; readers: UserRole[] };

const PLATFORM: UserRole[] = ['SUPER_ADMIN', 'COMMERCIAL'];
const SCHOOL: UserRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'];
const EVERYONE = [...PLATFORM, ...SCHOOL];

/** A mixed school has the pages of every school. */
const EVERY_MENU = EVERYONE.flatMap((role) => menuOf(role, 'MIXED'));

/** Every account opens it, and it sends each one to where they start. */
const HOME = '/dashboard';

/** They say themselves whose they are, with the way to one's own, to those who have one. */
const SELF_EXPLAINED = ['/hr', '/mon-dossier'];

/** Open to these roles, and left out of their menu on purpose. */
export const LEFT_OUT: Partial<Record<UserRole, string[]>> = {
  // A primary school may keep a journal on the phone: its families are told of it, and read it here.
  SCHOOL_ADMIN: ['/journal'],
  TEACHER: ['/journal'],
  PARENT: ['/journal'],
  // Each school has to say whether its staff may see the till: nothing asks it yet.
  STAFF: ['/caisse', '/caisse/closures', '/depenses', '/fournisseurs'],
};

/** What stands between somebody and a page, by its address; `null` when it opens. */
export function closedPage(
  role: UserRole,
  school: TenantType | null,
  pathname: string,
): ClosedPage | null {
  const asked = currentPage(EVERY_MENU, pathname)?.item;
  if (!asked || isItemActive(pathname, HOME)) return null;

  const readers = EVERYONE.filter((reader) => isMadeFor(reader, school, asked.href));
  if (readers.includes(role)) return null;
  if (!school && readers.length === 0) return PLATFORM.includes(role) ? { why: 'noSchool' } : null;
  if (role !== 'PARENT' && SELF_EXPLAINED.includes(asked.href)) return null;
  if (readers.length > 0) return { why: 'others', name: asked.name, readers };
  return { why: 'primarySchools' };
}

function isMadeFor(role: UserRole, school: TenantType | null, href: string): boolean {
  const isInMenu = menuOf(role, school).some(({ items }) =>
    items.some((page) => page.href === href),
  );
  return isInMenu || Boolean(school && LEFT_OUT[role]?.includes(href));
}
