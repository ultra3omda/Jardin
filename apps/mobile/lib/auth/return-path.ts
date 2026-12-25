import { router, type Href } from 'expo-router';
import { NON_TAB_ROUTES, getTabsForRole } from '@/lib/tabs';
import type { UserRole } from './types';

const HOME: Href = '/(app)/dashboard';

/** `/section` or `/section/…`: a page of this app, never another address. */
const IN_APP_PATH = /^\/([a-z]+)(?:\/|$)/;

/**
 * Where to go after a login: back to the page that asked for it, provided it is
 * a page of the app that this role has. The value comes from the address bar.
 */
export function pathAfterLogin(next: unknown, role: UserRole): Href {
  if (typeof next !== 'string') return HOME;
  const section = IN_APP_PATH.exec(next)?.[1];
  const sections: readonly string[] = [
    ...getTabsForRole(role).map((tab) => tab.name),
    ...NON_TAB_ROUTES,
  ];
  return section && sections.includes(section) ? (next as Href) : HOME;
}

/** Opens it over the list of its section, which "back" leads to. */
export function openAfterLogin(next: unknown, role: UserRole): void {
  router.replace(pathAfterLogin(next, role), { withAnchor: true });
}
