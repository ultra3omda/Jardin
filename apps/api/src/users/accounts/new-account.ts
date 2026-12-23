import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import type { SchoolAccountRole } from './school-account.roles';
import { generateTemporaryPassword } from './temporary-password';

export interface NewSchoolAccount {
  role: SchoolAccountRole;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
}

export interface PreparedAccount {
  data: Prisma.UserCreateManyInput;
  /** For the person who creates the account. Never stored nor logged. */
  tempPassword: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Everything an account needs to be usable at once: its own password, and an
 * address the school vouches for. Hashing is slow on purpose, so this must
 * never run inside a database transaction.
 */
export async function prepareAccount(
  tenantId: string,
  person: NewSchoolAccount,
  bcryptRounds: number,
): Promise<PreparedAccount> {
  const tempPassword = generateTemporaryPassword();
  return {
    tempPassword,
    data: {
      id: createId(),
      tenantId,
      role: person.role,
      email: normalizeEmail(person.email),
      passwordHash: await bcrypt.hash(tempPassword, bcryptRounds),
      firstName: person.firstName.trim(),
      lastName: person.lastName.trim(),
      phone: person.phone?.trim() || null,
      emailVerifiedAt: new Date(),
    },
  };
}
