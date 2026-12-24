import type { Prisma } from '@prisma/client';

/**
 * Makes those who write the same thing wait for each other until the end of the
 * transaction, so that what one of them has read is still true when it writes.
 */
export async function waitForTurn(tx: Prisma.TransactionClient, key: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
