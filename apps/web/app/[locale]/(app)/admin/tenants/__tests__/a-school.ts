import type { TenantSummary } from '@/lib/api/admin-tenants';

/** A school the platform has just prepared: its director has not answered yet. */
export function aSchool(overrides: Partial<TenantSummary> = {}): TenantSummary {
  return {
    id: 'oliviers',
    name: 'École des Oliviers',
    slug: 'oliviers',
    type: 'KINDERGARTEN',
    locale: 'ar',
    brand: null,
    createdAt: '2026-11-02T08:00:00.000Z',
    usersCount: 1,
    adminOnboarded: false,
    inviteStatus: 'pending',
    invitedEmail: 'lina@ecole.example',
    isDomainAutomated: false,
    customDomain: null,
    domainStatus: 'NONE',
    ...overrides,
  };
}

/** The answer to an invitation, sent again or for the first time. */
export function anInvite(invitedEmail: string, emailSent = true) {
  return {
    id: 'i2',
    url: 'https://klasso.test/register?token=nouveau',
    expiresAt: '2026-12-30T08:00:00.000Z',
    invitedEmail,
    emailSent,
  };
}
