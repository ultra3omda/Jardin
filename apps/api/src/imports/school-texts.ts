import type { Locale } from '@ecole-saas/shared';
import { type Prisma, TenantType } from '@prisma/client';

import { importTexts, type ImportTexts } from './texts';

/**
 * What is said of a file to whoever sends it: in their language, with the words of their
 * school. The platform has none, and uses those of a primary school.
 */
export async function textsForSchool(
  db: Pick<Prisma.TransactionClient, 'tenant'>,
  tenantId: string | null,
  locale: Locale,
): Promise<ImportTexts> {
  if (!tenantId) return importTexts(locale);
  const school = await db.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { type: true },
  });
  return importTexts(locale, school.type === TenantType.KINDERGARTEN);
}
