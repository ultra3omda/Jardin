import type { OrganizationSummary } from '@/lib/api/commercial';
import type { AuthUser } from '@/lib/auth/types';
import { TEACHER } from '@/lib/test-utils/sessions';

/** Somebody of Klasso who registers schools, and belongs to none. */
export const SALES_AGENT: AuthUser = {
  ...TEACHER,
  id: 'user-agent',
  tenantId: null,
  role: 'COMMERCIAL',
};

/** A school that a sales agent has registered: its director uses it already. */
export function anOrganization(overrides: Partial<OrganizationSummary> = {}): OrganizationSummary {
  return {
    id: 'jasmins',
    name: 'Les Jasmins',
    slug: 'les-jasmins',
    type: 'PRIMARY_SCHOOL',
    locale: 'fr',
    status: 'ACTIVE',
    onboardingCompleted: true,
    createdAt: '2026-06-01T08:00:00.000Z',
    inviteStatus: 'consumed',
    contractsCount: 1,
    ...overrides,
  };
}
