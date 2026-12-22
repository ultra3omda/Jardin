import { randomBytes } from 'node:crypto';

import { createId } from '@paralleldrive/cuid2';
import { Locale, UserRole, type PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

export const PLATFORM_SUPER_ADMIN_EMAIL = 'support@klasso.tn';

const BCRYPT_ROUNDS = 12;
const UNUSABLE_PASSWORD_BYTES = 32;

/**
 * Makes sure the real platform super-admin exists, and nothing more.
 *
 * This account is NOT a demo account, so it must never carry the demo
 * password, which is documented publicly:
 *   - a new account gets a random password that is thrown away; nobody can log
 *     in until `scripts/reset-super-admin-password.ts` sets a real one;
 *   - an existing account is returned as is — a re-seed must not overwrite the
 *     password its owner chose.
 */
export async function ensurePlatformSuperAdmin(
  prisma: Pick<PrismaClient, 'user'>,
): Promise<{ id: string }> {
  const existing = await prisma.user.findFirst({
    where: { tenantId: null, email: PLATFORM_SUPER_ADMIN_EMAIL },
  });
  if (existing) return existing;

  const unusablePassword = randomBytes(UNUSABLE_PASSWORD_BYTES).toString('base64url');
  return prisma.user.create({
    data: {
      id: createId(),
      tenantId: null,
      email: PLATFORM_SUPER_ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(unusablePassword, BCRYPT_ROUNDS),
      firstName: 'Support',
      lastName: 'Klasso',
      role: UserRole.SUPER_ADMIN,
      locale: Locale.fr,
      emailVerifiedAt: new Date(),
    },
  });
}
