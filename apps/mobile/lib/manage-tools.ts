import type { TenantType, UserRole } from '@/lib/auth/types';
import {
  DOMAIN_ORDER,
  MANAGE_ENTRIES,
  TOOLS,
  isManagePage,
  type ManageDomain,
  type Tool,
} from '@/lib/manage-hub';

function isOf(school: TenantType, tool: Tool): boolean {
  const { schools } = MANAGE_ENTRIES[tool];
  return !schools || schools.includes(school);
}

/** What someone finds in the hub: every screen made for them that no tab opens, and no other. */
export function toolsFor(role: UserRole, school: TenantType): Tool[] {
  return TOOLS.filter((tool) => {
    const { roles, leftOutFor } = MANAGE_ENTRIES[tool];
    return roles.includes(role) && !leftOutFor?.includes(role) && isOf(school, tool);
  });
}

/** Their tools by domain, in the order of the hub, without the domains that would be empty. */
export function toolGroups(
  role: UserRole,
  school: TenantType,
): { domain: ManageDomain; tools: Tool[] }[] {
  const all = toolsFor(role, school);
  return DOMAIN_ORDER.map((domain) => ({
    domain,
    tools: all.filter((tool) => MANAGE_ENTRIES[tool].domain === domain),
  })).filter(({ tools }) => tools.length > 0);
}

/** Why a screen of the folder `manage` stays closed to someone who has its address, if it does. */
export function whyClosed(
  name: string,
  role: UserRole,
  school: TenantType,
): 'role' | 'school' | null {
  if (!isManagePage(name) || !MANAGE_ENTRIES[name].roles.includes(role)) return 'role';
  return isOf(school, name) ? null : 'school';
}
