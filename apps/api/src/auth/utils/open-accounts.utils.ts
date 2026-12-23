import type { Prisma } from '@prisma/client';

import { normalizeEmail } from '../../users/accounts/new-account';

/**
 * The accounts an e-mail address can sign in to: those that are not closed, in
 * a school that still exists. Naming a school leaves platform accounts out,
 * since they belong to none.
 */
export function openAccountsWhere(email: string, tenantSlug?: string): Prisma.UserWhereInput {
  return {
    email: normalizeEmail(email),
    deletedAt: null,
    ...(tenantSlug
      ? { tenant: { slug: tenantSlug.toLowerCase(), deletedAt: null } }
      : { OR: [{ tenantId: null }, { tenant: { deletedAt: null } }] }),
  };
}
