/** Empties a demo school, and nothing but a demo school. */
import { Prisma } from '@prisma/client';

import { DEMO_TENANT_SLUG_PREFIX } from '../../src/admin/constants/demo-tenants';
import { DEMO_SCHOOL_SLUGS, type DemoSchoolSlug } from '../../src/demo-login/demo-login.tenants';
import { TABLES } from './school-rows';

/**
 * Not the content of the school: its accounts and its journal are dealt with one by
 * one, what the sales team signed is not ours, and a visitor who is in the demo at
 * that hour stays in.
 */
const APART: ReadonlySet<Prisma.ModelName> = new Set([
  'User',
  'AuditLog',
  'Contract',
  'RefreshToken',
]);

/** How many people opened the demo is worth keeping; what they typed in it is not. */
const DEMO_OPENED = 'demo.login';

const CONTENT = TABLES.filter(({ name, hasTenantId }) => hasTenantId && !APART.has(name)).reverse();

export interface DemoSchoolRef {
  id: string;
  slug: DemoSchoolSlug;
}

/**
 * Deletes everything a demo school holds but the given accounts. A new table with a
 * `tenantId` is emptied too, without a word to add here.
 */
export async function clearSchool(
  tx: Prisma.TransactionClient,
  school: DemoSchoolRef,
  keptAccounts: string[],
): Promise<void> {
  await assertDemoSchool(tx, school);
  const tenantId = school.id;
  for (const { dbName } of CONTENT) {
    await tx.$executeRaw`DELETE FROM ${Prisma.raw(`"${dbName}"`)} WHERE "tenantId" = ${tenantId}`;
  }
  await tx.auditLog.deleteMany({ where: { tenantId, action: { not: DEMO_OPENED } } });
  await tx.user.deleteMany({ where: { tenantId, id: { notIn: keptAccounts } } });
}

/** The id and the name must be those of one same school, which must be in the closed list. */
async function assertDemoSchool(
  tx: Prisma.TransactionClient,
  { id, slug }: DemoSchoolRef,
): Promise<void> {
  const school = await tx.tenant.findUnique({ where: { id }, select: { slug: true } });
  const isDemo = DEMO_SCHOOL_SLUGS.includes(slug) && slug.startsWith(DEMO_TENANT_SLUG_PREFIX);
  if (!isDemo || school?.slug !== slug) {
    throw new Error(`Refused: the school ${id} (${slug}) is not one of the demo schools`);
  }
}
