import type { AuthTenant, AuthUser } from '@/lib/auth/types';

import { ACCOUNT, domain, page, type MenuDomain } from './menu-parts';
import { schoolMenu } from './school-menu';

const ORGANIZATIONS = [
  page('organizations', { href: '/commercial' }),
  page('newOrg', { href: '/commercial/new' }),
];

/** Agents sign contracts and open schools: they see nothing of a school, nor of the platform. */
const SALES = [domain('commercial', 'sales', ORGANIZATIONS), ACCOUNT];

const PLATFORM = [
  domain('plateforme', 'platform', [
    page('dashboard', { href: '/admin' }),
    page('tenants', { href: '/admin/tenants' }),
    page('demoRequests', { href: '/admin/demo' }),
    page('inviteTokens', { href: '/admin/invite-tokens' }),
  ]),
  domain('commercial', 'sales', [...ORGANIZATIONS, page('agents', { href: '/commercial/agents' })]),
  domain('systeme', 'system', [
    page('audit', { href: '/admin/audit' }),
    page('analytics', { href: '/admin/analytics' }),
  ]),
  ACCOUNT,
];

/** What somebody finds in the back-office: every page made for them, and no other. */
export function getNavForUser(user: AuthUser, tenant: AuthTenant | null): MenuDomain[] {
  if (user.role === 'SUPER_ADMIN') return PLATFORM;
  if (user.role === 'COMMERCIAL') return SALES;
  return tenant ? schoolMenu(user.role, tenant.type) : [];
}
