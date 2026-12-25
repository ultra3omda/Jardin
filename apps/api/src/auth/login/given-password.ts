import type { User } from '@prisma/client';

import { isSchoolAccountRole } from '../../users/accounts/school-account.roles';

const FOUR_DIGITS = /^\d{4}$/;

type Owner = Pick<User, 'role' | 'firstName' | 'emailVerifiedAt' | 'passwordChangedAt'>;

/**
 * Accounts opened by a school used to be given the first name and four digits:
 * ten thousand tries for whoever knows the name. None of them could sign in at
 * the time, so nobody loses a password they use. A confirmed address or a
 * changed password means that the account has been taken over by its owner.
 */
export function isOutdatedGivenPassword(owner: Owner, password: string): boolean {
  if (owner.emailVerifiedAt || owner.passwordChangedAt) return false;
  if (!isSchoolAccountRole(owner.role)) return false;
  const name = owner.firstName.toLowerCase().replace(/\s/g, '');
  return password.startsWith(name) && FOUR_DIGITS.test(password.slice(name.length));
}
