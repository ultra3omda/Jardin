import type { StaffUser } from '@/lib/api/staff';

const CLOSED_ON = '2026-11-30T09:00:00.000Z';

/** An account of the school, as its lists give it. */
export function anAccount(
  id: string,
  firstName: string,
  overrides: Partial<StaffUser & { phone: string | null }> = {},
): StaffUser & { phone: string | null } {
  return {
    id,
    firstName,
    lastName: 'Gharbi',
    email: `${id}@ecole.test`,
    phone: null,
    role: 'TEACHER',
    createdAt: '2025-09-01T08:00:00.000Z',
    deletedAt: null,
    hasAccess: true,
    ...overrides,
  };
}

export const closed = { deletedAt: CLOSED_ON };
