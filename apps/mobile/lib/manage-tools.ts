import type { TenantType, UserRole } from '@/lib/auth/types';
import { MANAGE_ENTRIES, type ManageEntry } from '@/lib/manage-hub';

const MANAGE_FOLDER = '/(app)/manage/';

function isOf(school: TenantType, { schools }: ManageEntry): boolean {
  return !schools || schools.includes(school);
}

function inItsWords(school: TenantType, { nursery, ...entry }: ManageEntry): ManageEntry {
  return school === 'KINDERGARTEN' ? { ...entry, ...nursery } : entry;
}

/** What someone finds in the hub: every screen made for them that no tab opens, and no other. */
export function toolsFor(role: UserRole, school: TenantType): ManageEntry[] {
  return MANAGE_ENTRIES.filter(
    (entry) =>
      entry.roles.includes(role) && !entry.leftOutFor?.includes(role) && isOf(school, entry),
  ).map((entry) => inItsWords(school, entry));
}

/** The screens of the folder `manage`, with their title. */
export function manageScreens(school: TenantType): { name: string; title: string }[] {
  return MANAGE_ENTRIES.filter(({ route }) => route.startsWith(MANAGE_FOLDER)).map((entry) => ({
    name: entry.route.slice(MANAGE_FOLDER.length),
    title: inItsWords(school, entry).title,
  }));
}

/** Why a screen of the folder `manage` stays closed to someone who has its address, if it does. */
export function whyClosed(
  name: string,
  role: UserRole,
  school: TenantType,
): 'role' | 'school' | null {
  const entry = MANAGE_ENTRIES.find(({ route }) => route === `${MANAGE_FOLDER}${name}`);
  if (!entry?.roles.includes(role)) return 'role';
  return isOf(school, entry) ? null : 'school';
}
