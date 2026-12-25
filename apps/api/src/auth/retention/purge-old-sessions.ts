import { Prisma, type PrismaClient } from '@prisma/client';

import { ENDED_KEPT_MS, USUAL_PLACE_MS } from './how-long';

/** Removed by one statement, which holds them for an instant: the schools may be at work. */
const ROWS_AT_ONCE = 10_000;

/** Every page load leaves one, with the address and the browser of the person. */
const RENEWALS = ['auth.refresh', 'auth.refresh.grace_window'];

type Table =
  | 'refresh_tokens'
  | 'email_verification_tokens'
  | 'password_reset_tokens'
  | 'audit_logs';

/** How many rows went. Counts only: they end up in a log that anybody may read. */
export interface OldSessionsPurge {
  sessionTokens: number;
  addressLinks: number;
  passwordLinks: number;
  renewalTraces: number;
}

/**
 * Removes the sessions and the links that ended long ago, and the old traces of the renewals.
 * In every school at once, by their dates alone: nothing about anybody is read.
 *
 * A token that was used up stays until its own end, and 30 days more: somebody coming back with
 * it is how a theft is noticed (SessionRenewalService). Tokens end in the order they were given,
 * so a session in use only loses its beginning, never the way to its last token.
 *
 * @param db the client itself, not a transaction: each statement ends by itself, and what it
 * removed stays removed when a later one fails.
 */
export async function purgeOldSessions(db: PrismaClient): Promise<OldSessionsPurge> {
  const now = Date.now();
  const ended = Prisma.sql`"expiresAt" < ${new Date(now - ENDED_KEPT_MS)}`;
  const oldRenewals = Prisma.sql`"action" IN (${Prisma.join(RENEWALS)})
    AND "createdAt" < ${new Date(now - USUAL_PLACE_MS)}`;

  return {
    sessionTokens: await removeFrom(db, 'refresh_tokens', ended),
    addressLinks: await removeFrom(db, 'email_verification_tokens', ended),
    passwordLinks: await removeFrom(db, 'password_reset_tokens', ended),
    renewalTraces: await removeFrom(db, 'audit_logs', oldRenewals),
  };
}

/** By turns, until one finds fewer rows than it may take. */
async function removeFrom(db: PrismaClient, table: Table, which: Prisma.Sql): Promise<number> {
  const rows = Prisma.raw(`"${table}"`);
  let total = 0;
  let removed: number;
  do {
    removed = await db.$executeRaw`
      DELETE FROM ${rows}
      WHERE "id" IN (SELECT "id" FROM ${rows} WHERE ${which} LIMIT ${ROWS_AT_ONCE})`;
    total += removed;
  } while (removed === ROWS_AT_ONCE);
  return total;
}
