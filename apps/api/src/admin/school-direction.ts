import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { User } from '@prisma/client';

/** An account prepared for a director, which nobody has confirmed nor used. */
export const NEVER_USED = { emailVerifiedAt: null, lastLoginAt: null, deletedAt: null } as const;

/** Somebody has made the account theirs: no invitation may touch it any more. */
export function hasJoined(account: Pick<User, 'emailVerifiedAt' | 'lastLoginAt'>): boolean {
  return Boolean(account.emailVerifiedAt || account.lastLoginAt);
}

/** Nobody is left to invite: the school has its director. */
export function alreadyDirected(): BadRequestException {
  return new BadRequestException({
    code: 'TENANT_ALREADY_ONBOARDED',
    message: "Quelqu'un dirige déjà cet établissement : il n'y a plus d'invitation à renvoyer.",
  });
}

export function directorAddressUnknown(): BadRequestException {
  return new BadRequestException({
    code: 'TENANT_HAS_NO_ADMIN',
    message: "Aucune adresse n'est connue pour cet établissement : indiquez celle du directeur.",
  });
}

export function tenantNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'TENANT_NOT_FOUND',
    message: "Cet établissement n'existe pas ou n'existe plus.",
  });
}
