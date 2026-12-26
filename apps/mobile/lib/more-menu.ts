import type { TenantType, UserRole } from '@/lib/auth/types';
import { hrefOf } from '@/lib/manage-hub';
import { toolsFor } from '@/lib/manage-tools';
import { beyondTheBar, hasTabFor, type MobileTab } from '@/lib/tabs';

const GROUP = '/(app)/';
/** The tab « Plus »: the hub of the tools. */
export const MORE = 'manage';

/** The address of the first screen of a section. */
export const routeOf = (tab: MobileTab): string => `${GROUP}${tab.name}`;

/**
 * What the bar of someone has no room for and none of their tools opens: their own pages, such as
 * their profile, listed at the end of « Plus ».
 */
export function ownPages(role: UserRole, school: TenantType): MobileTab[] {
  const tools = toolsFor(role, school).map(hrefOf);
  return beyondTheBar(role, school).filter((tab) => !tools.includes(routeOf(tab)));
}

/**
 * The screens that « Plus » leads to, by their name among the tabs: what the bar has no room for,
 * and the tools that live in another section. None for somebody whose bar has no « Plus ».
 */
export function reachedFromMore(role: UserRole, school: TenantType | undefined): string[] {
  if (!hasTabFor(role, MORE)) return [];
  const tools = school ? toolsFor(role, school).map(hrefOf) : [];
  return [...tools, ...beyondTheBar(role, school).map(routeOf)].map((route) =>
    route.slice(GROUP.length),
  );
}
