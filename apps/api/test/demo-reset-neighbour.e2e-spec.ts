/** The reset of the demo schools deletes a lot: no other school may notice it. */
import { createId } from '@paralleldrive/cuid2';
import { PrismaClient, TenantType, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { clearSchool, type DemoSchoolRef } from '../prisma/demo/clear-school';
import { clockAt } from '../prisma/demo/demo-clock';
import { describeSchool } from '../prisma/demo/demo-school';
import { PRIMARY_PLAN } from '../prisma/demo/primary/primary-plan';
import { resetDemoSchools } from '../prisma/demo/reset-demo-schools';
import { schoolRows } from '../prisma/demo/school-content';
import { writeRows } from '../prisma/demo/school-rows';
import { ensureSubscriptionPlans } from '../prisma/demo/subscription-plans';
import { DEMO_SCHOOL_SLUGS, type DemoSchoolSlug } from '../src/demo-login/demo-login.tenants';
import { deleteSchools } from './support/delete-schools';
import { contentOf } from './support/school-content';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const NOW = new Date('2026-12-23T02:30:00.000Z');
const LATER = new Date('2027-03-10T02:30:00.000Z');

const db = new PrismaClient();

/** Names that only look like those of the demo: neither is in the closed list. */
const NEIGHBOURS = ['demolins-voisine', 'demo-voisine'];

describe('The reset of the demo schools, next to other schools (e2e)', () => {
  let neighbours: string[];

  const demoId = async (): Promise<string> =>
    (await db.tenant.findUniqueOrThrow({ where: { slug: 'demo-ecole' } })).id;

  /** A school with rows in every table that the demo writes to. */
  const openNeighbour = async (slug: string): Promise<string> => {
    const id = createId();
    await db.tenant.create({
      data: { id, slug, name: 'École voisine', type: TenantType.PRIMARY_SCHOOL },
    });
    const plan = await db.subscriptionPlan.findUniqueOrThrow({ where: { code: 'starter-annual' } });
    const school = describeSchool({
      id,
      slug: slug as DemoSchoolSlug,
      name: 'École voisine',
      clock: clockAt(NOW),
      plan: PRIMARY_PLAN,
    });
    const team = ['admin', 'prof', 'parent', 'staff'].map((key) => ({
      id: school.accountId(key),
      email: `${key}@${slug}.example`,
      passwordHash: createId(),
      firstName: key,
      lastName: 'Voisin',
      role: UserRole.SCHOOL_ADMIN,
    }));
    await db.$transaction(async (tx) => {
      await writeRows(tx, id, { User: team });
      await writeRows(tx, id, schoolRows(school, { plan, passwordHash: createId() }));
    });
    return id;
  };

  const removeSchools = async (): Promise<void> => {
    const schools = await db.tenant.findMany({
      where: { slug: { in: [...DEMO_SCHOOL_SLUGS, ...NEIGHBOURS] } },
      select: { id: true },
    });
    await deleteSchools(
      db,
      schools.map(({ id }) => id),
    );
  };

  beforeAll(async () => {
    await ensureSubscriptionPlans(db);
    await removeSchools();
    await resetDemoSchools(db, NOW);
    neighbours = [];
    for (const slug of NEIGHBOURS) neighbours.push(await openNeighbour(slug));
  });

  afterAll(async () => {
    await removeSchools();
    await db.$disconnect();
  });

  it('leaves everything in them untouched', async () => {
    const before = [await contentOf(db, neighbours[0]), await contentOf(db, neighbours[1])];
    const demo = await contentOf(db, await demoId());
    expect(Object.keys(before[0])).toEqual(Object.keys(demo));

    await resetDemoSchools(db, LATER);

    expect([await contentOf(db, neighbours[0]), await contentOf(db, neighbours[1])]).toEqual(
      before,
    );
  });

  it('refuses to clear them, even under the id or the name of a demo school', async () => {
    const demo = await demoId();
    const contents = async () => [await contentOf(db, neighbours[0]), await contentOf(db, demo)];
    const before = await contents();

    const claims = [
      { id: neighbours[0], slug: 'demo-ecole' },
      { id: neighbours[0], slug: NEIGHBOURS[0] },
      { id: neighbours[1], slug: NEIGHBOURS[1] },
      { id: demo, slug: 'demo-maternelle' },
      { id: demo, slug: NEIGHBOURS[1] },
      { id: createId(), slug: 'demo-ecole' },
    ] as DemoSchoolRef[];
    for (const claim of claims) {
      await expect(db.$transaction((tx) => clearSchool(tx, claim, []))).rejects.toThrow(
        /not one of the demo schools/,
      );
    }

    expect(await contents()).toEqual(before);
  });
});
