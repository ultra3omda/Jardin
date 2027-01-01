import type { Prisma } from '@prisma/client';

import { OPEN_ACCOUNT } from '../../common/people/open-account';
import { normalizeEmail } from '../../users/accounts/new-account';

/**
 * The accounts an e-mail address can sign in to: those that are open, in
 * a school that still exists. Naming a school leaves platform accounts out,
 * since they belong to none.
 */
export function openAccountsWhere(email: string, tenantSlug?: string): Prisma.UserWhereInput {
  return {
    email: normalizeEmail(email),
    ...OPEN_ACCOUNT,
    ...(tenantSlug
      ? { tenant: { slug: tenantSlug.toLowerCase(), deletedAt: null } }
      : { OR: [{ tenantId: null }, { tenant: { deletedAt: null } }] }),
  };
}
