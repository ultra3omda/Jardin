import type { PrismaClient } from '@prisma/client';

import { SCHOOL_TABLES } from './schema';

/** For several hundred schools at once, on a busy machine. */
const DELETION_TIMEOUT_MS = 60_000;

/** Removes schools with everything they hold, the rows that link to others first. */
export async function deleteSchools(
  db: Pick<PrismaClient, '$transaction'>,
  tenantIds: string[],
): Promise<void> {
  await db.$transaction(
    async (tx) => {
      for (const { dbName, hasTenantId } of [...SCHOOL_TABLES].reverse()) {
        if (!hasTenantId) continue;
        await tx.$executeRawUnsafe(`DELETE FROM "${dbName}" WHERE "tenantId" = ANY($1)`, tenantIds);
      }
      await tx.tenant.deleteMany({ where: { id: { in: tenantIds } } });
    },
    { timeout: DELETION_TIMEOUT_MS },
  );
}
