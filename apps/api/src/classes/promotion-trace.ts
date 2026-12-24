import type { Prisma } from '@prisma/client';
import { z } from 'zod';

/** Written with every promotion: the only place that says which pupil came from where. */
export const PROMOTION_COMMITTED = 'class.promotion_committed';
export const PROMOTION_UNDONE = 'class.promotion_undone';

/** Half a thousand pupils move in a few statements, but large ones. */
export const PROMOTION_TRANSACTION = { timeout: 30_000, maxWait: 10_000 } as const;

const traceSchema = z.object({
  promotionLogId: z.string(),
  moves: z.array(
    z.object({ fromClassId: z.string(), to: z.string(), studentIds: z.array(z.string()) }),
  ),
});

export type PromotionTrace = z.infer<typeof traceSchema> & {
  action: string;
  createdAt: Date;
};

/** One promotion at a time per school: two clicks must not move or log anybody twice. */
export async function lockPromotions(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`class-promotion:${tenantId}`}, 0))`;
}

/** What the audit trail kept of the promotions of a school since a date, undone or not. */
export async function tracesSince(
  db: Pick<Prisma.TransactionClient, 'auditLog'>,
  tenantId: string,
  since: Date,
): Promise<PromotionTrace[]> {
  const rows = await db.auditLog.findMany({
    where: {
      tenantId,
      action: { in: [PROMOTION_COMMITTED, PROMOTION_UNDONE] },
      createdAt: { gte: since },
    },
    select: { action: true, createdAt: true, metadata: true },
    orderBy: { createdAt: 'asc' },
  });
  return rows.flatMap(({ action, createdAt, metadata }) => {
    const trace = traceSchema.safeParse(metadata);
    return trace.success ? [{ ...trace.data, action, createdAt }] : [];
  });
}
