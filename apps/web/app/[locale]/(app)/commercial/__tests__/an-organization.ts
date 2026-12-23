import type { CommercialAgent, OrganizationSummary } from '@/lib/api/commercial';

/** A school an agent has just signed: neither its director nor its contract is there yet. */
export function anOrganization(overrides: Partial<OrganizationSummary> = {}): OrganizationSummary {
  return {
    id: 'jasmins',
    name: 'Les Jasmins',
    slug: 'jasmins',
    type: 'PRIMARY_SCHOOL',
    locale: 'fr',
    status: 'PENDING_ONBOARDING',
    onboardingCompleted: false,
    createdAt: '2026-11-02T08:00:00.000Z',
    inviteStatus: 'expired',
    invitedEmail: 'lina@ecole.example',
    contractsCount: 0,
    ...overrides,
  };
}

export function anAgent(id: string, firstName: string, isActive = true): CommercialAgent {
  return {
    id,
    email: `${id}@agents.example`,
    firstName,
    lastName: 'Gharbi',
    isActive,
    createdAt: '2026-11-02T08:00:00.000Z',
    lastLoginAt: null,
  };
}

/** The signed contract, as it is chosen on the computer of the agent. */
export const contractFile = (name = 'contrat.pdf') =>
  new File(['%PDF'], name, { type: 'application/pdf' });

/** Where the storage takes the file: another host, which knows nothing of our session. */
export const STORAGE = 'https://storage.test/contracts/c1.pdf';

export const uploadIssued = () => ({ uploadUrl: STORAGE, fileKey: 'contracts/c1.pdf' });
