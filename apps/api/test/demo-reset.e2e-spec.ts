/**
 * The demo schools are written again every night, and whenever the seed runs:
 * whatever visitors did to them, the same schools come back.
 */
import { createId } from '@paralleldrive/cuid2';
import { Prisma, PrismaClient, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDemoSchools, type ResetSchool } from '../prisma/demo/reset-demo-schools';
import { ensureSubscriptionPlans } from '../prisma/demo/subscription-plans';
import { DEMO_SCHOOL_SLUGS } from '../src/demo-login/demo-login.tenants';
import { deleteSchools } from './support/delete-schools';
import { contentOf, countsOf, type SchoolContent } from './support/school-content';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const NOW = new Date('2026-12-23T02:30:00.000Z');
const LATER = new Date('2027-03-10T02:30:00.000Z');

const db = new PrismaClient();
const DEMO_SCHOOLS = { slug: { in: [...DEMO_SCHOOL_SLUGS] } };

const schoolId = async (slug: string): Promise<string> =>
  (await db.tenant.findUniqueOrThrow({ where: { slug } })).id;

const demoContents = async (): Promise<SchoolContent[]> => {
  const contents: SchoolContent[] = [];
  for (const slug of DEMO_SCHOOL_SLUGS) contents.push(await contentOf(db, await schoolId(slug)));
  return contents;
};

const removeDemoSchools = async (): Promise<void> => {
  const schools = await db.tenant.findMany({ where: DEMO_SCHOOLS, select: { id: true } });
  await deleteSchools(
    db,
    schools.map(({ id }) => id),
  );
};

/** What somebody can do in ten minutes with the director's account, and a little more. */
async function goThrough(tenantId: string, directorId: string): Promise<void> {
  const now = new Date();
  await db.$transaction([
    db.student.updateMany({
      where: { tenantId, firstName: 'Lina' },
      data: { firstName: 'Test', medicalNotes: 'Asthme' },
    }),
    db.class.updateMany({ where: { tenantId, name: 'CP-A' }, data: { deletedAt: now } }),
    db.student.create({
      data: {
        id: createId(),
        tenantId,
        firstName: 'Une',
        lastName: 'Vraie Enfant',
        dateOfBirth: now,
        sex: 'F',
        classroom: 'CP-A',
        parentEmail: 'someone@example.com',
      },
    }),
    db.user.create({
      data: {
        id: createId(),
        tenantId,
        email: 'visitor@example.com',
        passwordHash: createId(),
        firstName: 'Un',
        lastName: 'Visiteur',
        role: UserRole.PARENT,
      },
    }),
    db.user.update({
      where: { id: directorId },
      data: { firstName: 'Zorro', deletedAt: now, expoPushToken: createId() },
    }),
    db.announcement.create({
      data: { id: createId(), tenantId, title: 'Non', body: 'Non', authorId: directorId },
    }),
    db.auditLog.create({
      data: { id: createId(), tenantId, action: 'student.deleted', resource: 'student' },
    }),
    db.tenant.update({
      where: { id: tenantId },
      data: {
        name: 'École des visiteurs',
        brand: Prisma.DbNull,
        locale: 'en',
        address: 'Chez un visiteur',
        phone: '0',
        contactEmail: 'visitor@example.com',
        taxId: '0',
      },
    }),
  ]);
}

const withoutSubscription = ({
  TenantSubscription: _subscription,
  PaymentTransaction: _payment,
  ...rest
}: SchoolContent): SchoolContent => rest;

/** A database that stops once everything is written, before any of it is kept. */
const stoppingAtTheEnd = {
  $transaction: (write: (tx: Prisma.TransactionClient) => Promise<ResetSchool[]>) =>
    db.$transaction(
      async (tx) => {
        const written = await write(tx);
        throw new Error(`stopped after ${written.length} schools`);
      },
      { timeout: 60_000 },
    ),
} as unknown as Pick<PrismaClient, '$transaction'>;

describe('The demo schools (e2e)', () => {
  beforeAll(async () => {
    await ensureSubscriptionPlans(db);
    await removeDemoSchools();
  });

  afterAll(async () => {
    await removeDemoSchools();
    await db.$disconnect();
  });

  it('appear on an empty database, with the eight accounts of the demo buttons', async () => {
    await resetDemoSchools(db, NOW);

    expect(
      await db.tenant.findMany({ where: DEMO_SCHOOLS, orderBy: { slug: 'asc' } }),
    ).toMatchObject([
      { slug: 'demo-ecole', type: 'PRIMARY_SCHOOL', status: 'ACTIVE', timezone: 'Africa/Tunis' },
      { slug: 'demo-maternelle', type: 'KINDERGARTEN', status: 'ACTIVE' },
    ]);
    const buttons = ['admin', 'prof', 'anim', 'parent', 'staff'];
    const accounts = await db.user.findMany({
      where: {
        tenant: DEMO_SCHOOLS,
        OR: buttons.map((key) => ({ email: { startsWith: `${key}@` } })),
      },
      select: { email: true, role: true },
      orderBy: { email: 'asc' },
    });
    expect(accounts.map(({ email, role }) => `${email} ${role}`)).toEqual([
      'admin@demo-ecole.klasso.tn SCHOOL_ADMIN',
      'admin@demo-maternelle.klasso.tn SCHOOL_ADMIN',
      'anim@demo-maternelle.klasso.tn TEACHER',
      'parent@demo-ecole.klasso.tn PARENT',
      'parent@demo-maternelle.klasso.tn PARENT',
      'prof@demo-ecole.klasso.tn TEACHER',
      'staff@demo-ecole.klasso.tn STAFF',
      'staff@demo-maternelle.klasso.tn STAFF',
    ]);
  });

  describe('once they are there', () => {
    let before: SchoolContent[];

    beforeEach(async () => {
      await resetDemoSchools(db, NOW);
      before = await demoContents();
    });

    it('are the same when they are written again', async () => {
      await resetDemoSchools(db, NOW);

      expect(await demoContents()).toEqual(before);
    });

    it('come back as they were after a visitor went through them', async () => {
      const tenantId = await schoolId('demo-ecole');
      const director = await db.user.findFirstOrThrow({
        where: { tenantId, role: UserRole.SCHOOL_ADMIN },
      });
      await goThrough(tenantId, director.id);

      await resetDemoSchools(db, NOW);

      expect(await demoContents()).toEqual(before);
      expect(await db.tenant.findUniqueOrThrow({ where: { id: tenantId } })).toMatchObject({
        name: 'Démo École Pilote',
        locale: 'fr',
        brand: { primaryColor: '#02a896' },
        address: 'Avenue de la Démonstration, Tunis',
        phone: '+216 00 000 000',
        contactEmail: 'contact@ecole.example',
        taxId: null,
      });
      expect(await db.user.findUniqueOrThrow({ where: { id: director.id } })).toMatchObject({
        firstName: 'Hatem',
        deletedAt: null,
        expoPushToken: null,
      });
      expect(await db.auditLog.count({ where: { tenantId, action: 'student.deleted' } })).toBe(0);
    });

    it('keep who opened the demo, and the visitors who are in it', async () => {
      const tenantId = await schoolId('demo-ecole');
      const teacher = await db.user.findFirstOrThrow({
        where: { tenantId, email: 'prof@demo-ecole.klasso.tn' },
      });
      const session = await db.refreshToken.create({
        data: {
          id: createId(),
          tenantId,
          userId: teacher.id,
          tokenHash: createId(),
          expiresAt: LATER,
        },
      });
      const visit = await db.auditLog.create({
        data: { id: createId(), tenantId, action: 'demo.login', resource: 'persona:staff' },
      });

      await resetDemoSchools(db, NOW);

      expect(await db.refreshToken.findUnique({ where: { id: session.id } })).not.toBeNull();
      expect(await db.auditLog.findUnique({ where: { id: visit.id } })).not.toBeNull();
    });

    it('move on with the calendar without growing', async () => {
      await resetDemoSchools(db, LATER);

      const steady = (content: SchoolContent): Record<string, number> => ({
        ...countsOf(content),
        SchoolCalendarEvent: 0,
      });
      expect((await demoContents()).map(steady)).toEqual(before.map(steady));
      const years = await db.class.groupBy({
        by: ['schoolYear'],
        where: { tenant: DEMO_SCHOOLS },
      });
      expect(years).toEqual([{ schoolYear: '2026-2027' }]);
    });

    it('have no subscription where Klasso has nothing on sale yet', async () => {
      const code = 'starter-annual';
      await db.subscriptionPlan.update({ where: { code }, data: { code: 'gone' } });

      try {
        await resetDemoSchools(db, NOW);
      } finally {
        await db.subscriptionPlan.update({ where: { code: 'gone' }, data: { code } });
      }

      expect(await demoContents()).toEqual(before.map(withoutSubscription));
    });

    it('stay as they are when they cannot be written to the end', async () => {
      await expect(resetDemoSchools(stoppingAtTheEnd, LATER)).rejects.toThrow(
        'stopped after 2 schools',
      );

      expect(await demoContents()).toEqual(before);
    });
  });
});
