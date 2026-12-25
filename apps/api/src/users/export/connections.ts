import type { Prisma } from '@prisma/client';

import { ACTIONS_KEPT } from './what-it-holds';

type Db = Prisma.TransactionClient;

const OLDEST_FIRST = { createdAt: 'asc' } as const;

/** Where and when somebody used their account. Never the tokens, nor their prints. */
export async function readConnections(db: Db, userId: string) {
  const [sessions, actions, emailChecks, passwordResets, invitations] = await Promise.all([
    db.refreshToken.findMany({
      where: { userId },
      orderBy: OLDEST_FIRST,
      select: { createdAt: true, expiresAt: true, revokedAt: true, ip: true, userAgent: true },
    }),
    // Without the details of each action: they are often about somebody else.
    db.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: ACTIONS_KEPT,
      select: { createdAt: true, action: true, resource: true, ip: true, userAgent: true },
    }),
    db.emailVerificationToken.findMany({
      where: { userId },
      orderBy: OLDEST_FIRST,
      select: { createdAt: true, expiresAt: true, consumedAt: true },
    }),
    db.passwordResetToken.findMany({
      where: { userId },
      orderBy: OLDEST_FIRST,
      select: { createdAt: true, expiresAt: true, consumedAt: true, ip: true, userAgent: true },
    }),
    db.inviteToken.findMany({
      where: { createdById: userId },
      orderBy: OLDEST_FIRST,
      select: {
        invitedEmail: true,
        intendedRole: true,
        createdAt: true,
        expiresAt: true,
        consumedAt: true,
      },
    }),
  ]);
  return { sessions, actions, emailChecks, passwordResets, invitations };
}
