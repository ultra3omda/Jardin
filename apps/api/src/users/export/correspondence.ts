import type { Prisma } from '@prisma/client';

import type { SchoolMember } from './family';

const OLDEST_FIRST = { createdAt: 'asc' } as const;

/** What somebody wrote and what they were told. The messages they received are not theirs. */
export async function readCorrespondence(
  db: Prisma.TransactionClient,
  { id, tenantId }: SchoolMember,
) {
  const [messagesSent, notifications] = await Promise.all([
    db.message.findMany({
      where: { senderId: id, tenantId },
      orderBy: OLDEST_FIRST,
      select: { conversationId: true, body: true, createdAt: true, readAt: true },
    }),
    db.notification.findMany({
      where: { userId: id, tenantId },
      orderBy: OLDEST_FIRST,
      select: { type: true, title: true, body: true, createdAt: true, readAt: true },
    }),
  ]);
  return { messagesSent, notifications };
}
