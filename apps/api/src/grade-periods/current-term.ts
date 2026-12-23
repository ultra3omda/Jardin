import { currentPeriod, DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import type { GradePeriod } from '@prisma/client';

import type { PrismaService } from '../common/prisma/prisma.service';

/** Today's date where the school is. */
export async function schoolDay(
  prisma: Pick<PrismaService, 'tenant'>,
  tenantId: string,
  at: Date = new Date(),
): Promise<string> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return isoDateIn(tenant?.timezone ?? DEFAULT_TIME_ZONE, at);
}

/**
 * The term the school is in today, by its own calendar, or null when it has
 * none. The one rule for every screen that shows "the current term": being open
 * says nothing, since a school opens the three terms of the year in September.
 */
export async function findCurrentTerm(
  prisma: Pick<PrismaService, 'tenant' | 'gradePeriod'>,
  tenantId: string,
  at: Date = new Date(),
): Promise<GradePeriod | null> {
  const [today, terms] = await Promise.all([
    schoolDay(prisma, tenantId, at),
    prisma.gradePeriod.findMany({ where: { tenantId } }),
  ]);
  return currentPeriod(terms, today);
}
