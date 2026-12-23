import { UserRole } from '@prisma/client';

/**
 * Roles whose accounts are opened by the school itself. The school vouches for
 * the address, so these people never have to confirm it before signing in.
 */
export const SCHOOL_ACCOUNT_ROLES = [UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT] as const;

export type SchoolAccountRole = (typeof SCHOOL_ACCOUNT_ROLES)[number];

export function isSchoolAccountRole(role: UserRole): role is SchoolAccountRole {
  return SCHOOL_ACCOUNT_ROLES.some((candidate) => candidate === role);
}
