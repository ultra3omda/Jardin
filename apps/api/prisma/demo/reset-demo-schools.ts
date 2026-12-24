/** Writes the demo schools again as they should be today, whatever happened to them. */
import type { Prisma, PrismaClient, SubscriptionPlan } from '@prisma/client';

import { DEMO_SCHOOL_SLUGS, type DemoSchoolSlug } from '../../src/demo-login/demo-login.tenants';
import { clearSchool } from './clear-school';
import { clockAt, type DemoClock } from './demo-clock';
import { addressOf, describeSchool } from './demo-school';
import { demoPasswordHash } from './demo-password';
import { knownPersonas, openTenant, restorePersonas } from './open-school';
import { planOf, schoolRows, type ContentSettings } from './school-content';
import { writeRows } from './school-rows';

/** Both schools have fewer than fifty pupils. */
const PLAN_CODE = 'starter-annual';

const TRANSACTION = { maxWait: 10_000, timeout: 120_000 };

export interface ResetSchool {
  id: string;
  slug: DemoSchoolSlug;
}

/**
 * All in one transaction: a failure leaves both schools as they were, and visitors
 * see the old one until the new one is complete.
 */
export async function resetDemoSchools(
  db: Pick<PrismaClient, '$transaction'>,
  now: Date,
): Promise<ResetSchool[]> {
  const clock = clockAt(now);
  const passwordHash = await demoPasswordHash();
  return db.$transaction(async (tx) => {
    const settings = { plan: await planOnSale(tx), passwordHash };
    const schools: ResetSchool[] = [];
    for (const slug of DEMO_SCHOOL_SLUGS)
      schools.push(await resetSchool(tx, slug, clock, settings));
    return schools;
  }, TRANSACTION);
}

async function resetSchool(
  tx: Prisma.TransactionClient,
  slug: DemoSchoolSlug,
  clock: DemoClock,
  settings: ContentSettings,
): Promise<ResetSchool> {
  const tenant = await openTenant(tx, slug, clock.now);
  const accounts = await knownPersonas(tx, tenant);
  const school = describeSchool({ ...tenant, clock, plan: planOf(slug) }, accounts);

  await clearSchool(tx, tenant, [...accounts.values()]);
  await restorePersonas(tx, tenant, { clock, passwordHash: settings.passwordHash }, (email) =>
    school.accountId(email.replace(addressOf(slug, ''), '')),
  );
  await writeRows(tx, tenant.id, schoolRows(school, settings));
  return { id: tenant.id, slug };
}

/** The offers are the same for every school: the reset reads them, only the seed writes them. */
async function planOnSale(tx: Prisma.TransactionClient): Promise<SubscriptionPlan> {
  const plan = await tx.subscriptionPlan.findUnique({ where: { code: PLAN_CODE } });
  if (!plan) throw new Error(`The plan ${PLAN_CODE} is missing: run the seed first`);
  return plan;
}
