import { NotFoundException } from '@nestjs/common';
import type { User } from '@prisma/client';

/** An account prepared for a director, which nobody has confirmed nor used. */
export const NEVER_USED = { emailVerifiedAt: null, lastLoginAt: null, deletedAt: null } as const;

/** Somebody has made the account theirs: no invitation may touch it any more. */
export function hasJoined(account: Pick<User, 'emailVerifiedAt' | 'lastLoginAt'>): boolean {
  return Boolean(account.emailVerifiedAt || account.lastLoginAt);
}

export function tenantNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'TENANT_NOT_FOUND',
    message: "Cet établissement n'existe pas ou n'existe plus.",
  });
}
