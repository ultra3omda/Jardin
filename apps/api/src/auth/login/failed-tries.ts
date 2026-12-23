import type { AuditLog } from '@prisma/client';

import type { PrismaService } from '../../common/prisma/prisma.service';

export const FAILED_ACTION = 'auth.login.failed';

/** A wrong password: when, and the address it came from. */
export type FailedTry = Pick<AuditLog, 'ip' | 'createdAt'>;

export interface TriesToRead {
  email: string;
  /** The address the password tried now comes from. */
  place: string | null;
  since: Date;
  /** How many of that place, of all the others together, and of each of them. */
  here: number;
  elsewhere: number;
  perOtherPlace: number;
}

/**
 * The latest wrong passwords tried on an e-mail. An attack leaves tens of
 * thousands of them in a day and every try reads them again: the database keeps
 * what the rules cannot tell apart.
 */
export function findFailedTries(
  db: Pick<PrismaService, '$queryRaw'>,
  { email, place, since, here, elsewhere, perOtherPlace }: TriesToRead,
): Promise<FailedTry[]> {
  return db.$queryRaw<FailedTry[]>`
    WITH "tries" AS (
      SELECT "ip", "createdAt",
        "ip" IS NOT DISTINCT FROM ${place} AS "isHere",
        row_number() OVER (PARTITION BY "ip" ORDER BY "createdAt" DESC) AS "rank"
      FROM "audit_logs"
      WHERE "action" = ${FAILED_ACTION}
        AND "createdAt" > ${since}
        AND "metadata"->>'email' = ${email}
    )
    SELECT "ip", "createdAt" FROM "tries"
    WHERE "rank" <= CASE WHEN "isHere" THEN ${here}::int ELSE ${perOtherPlace}::int END
    ORDER BY "isHere" DESC, "createdAt" DESC
    LIMIT ${here + elsewhere}`;
}
