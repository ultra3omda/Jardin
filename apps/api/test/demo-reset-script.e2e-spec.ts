/** The nightly reset as the server starts it: a script, whose output can go to a public log. */
import { execFile } from 'node:child_process';
import { join } from 'node:path';

import { createId } from '@paralleldrive/cuid2';
import { PrismaClient, TenantType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { demoNow } from '../prisma/demo/demo-clock';
import { resetDemoSchools } from '../prisma/demo/reset-demo-schools';
import { ensureSubscriptionPlans } from '../prisma/demo/subscription-plans';
import { DEMO_SCHOOL_SLUGS } from '../src/demo-login/demo-login.tenants';
import { deleteSchools } from './support/delete-schools';
import { contentOf, type SchoolContent } from './support/school-content';

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 });

const API_DIR = join(__dirname, '..');
const SCRIPT = 'scripts/reset-demo-tenants.ts';
const NEIGHBOUR = 'ecole-voisine-du-reset';
const TYPED_BY_A_VISITOR = 'Prénomdunvraienfant';

const SETTINGS = {
  NODE_ENV: 'production',
  SEED_NOW: '2026-12-23T02:30:00.000Z',
  // Nothing here may reach the files of a real storage.
  R2_ACCOUNT_ID: '',
  R2_ACCESS_KEY_ID: '',
  R2_SECRET_ACCESS_KEY: '',
};

const db = new PrismaClient();

const run = (args: string[] = [], env: Record<string, string> = {}) =>
  new Promise<{ code: unknown; output: string }>((resolve) => {
    execFile(
      process.execPath,
      ['--import', 'tsx', SCRIPT, ...args],
      { cwd: API_DIR, env: { ...process.env, ...SETTINGS, ...env } },
      (error, stdout, stderr) =>
        resolve({ code: error?.code ?? 0, output: `${stdout}\n${stderr}` }),
    );
  });

const contents = async (slugs: readonly string[]): Promise<SchoolContent[]> => {
  const found: SchoolContent[] = [];
  for (const slug of slugs) {
    const { id } = await db.tenant.findUniqueOrThrow({ where: { slug } });
    found.push(await contentOf(db, id));
  }
  return found;
};

async function removeSchools(): Promise<void> {
  const schools = await db.tenant.findMany({
    where: { slug: { in: [...DEMO_SCHOOL_SLUGS, NEIGHBOUR] } },
    select: { id: true },
  });
  await deleteSchools(
    db,
    schools.map(({ id }) => id),
  );
}

describe('The script of the nightly reset (e2e)', () => {
  beforeAll(async () => {
    await ensureSubscriptionPlans(db);
    await removeSchools();
    await resetDemoSchools(db, demoNow(SETTINGS));
    const { id } = await db.tenant.create({
      data: {
        id: createId(),
        slug: NEIGHBOUR,
        name: 'École voisine',
        type: TenantType.PRIMARY_SCHOOL,
      },
    });
    await db.student.create({
      data: {
        id: createId(),
        tenantId: id,
        firstName: 'Une',
        lastName: 'Voisine',
        dateOfBirth: new Date('2018-05-02'),
        sex: 'F',
        classroom: 'CP-A',
        parentEmail: 'voisine@example.com',
      },
    });
  });

  afterAll(async () => {
    await removeSchools();
    await db.$disconnect();
  });

  it('gives both demo schools back as they were, and leaves the other ones alone', async () => {
    const before = await contents([...DEMO_SCHOOL_SLUGS, NEIGHBOUR]);
    const inTheDemo = { tenant: { slug: { in: [...DEMO_SCHOOL_SLUGS] } } };
    await db.student.updateMany({ where: inTheDemo, data: { firstName: TYPED_BY_A_VISITOR } });
    await db.announcement.updateMany({ where: inTheDemo, data: { deletedAt: new Date() } });

    const { code, output } = await run();

    expect(code, output).toBe(0);
    expect(await contents([...DEMO_SCHOOL_SLUGS, NEIGHBOUR])).toEqual(before);
    for (const slug of DEMO_SCHOOL_SLUGS) expect(output).toContain(slug);
    expect(output).toContain('aucun stockage configuré');
    expect(output).not.toContain(TYPED_BY_A_VISITOR);
    expect(output).not.toContain(NEIGHBOUR);
    expect(output).not.toMatch(/@|password|mot de passe/i);
  });

  it('says what is left to do when the storage does not answer', async () => {
    const before = await contents(DEMO_SCHOOL_SLUGS);

    // The slash ends the host name: this storage is a closed port of this machine.
    const { code, output } = await run([], {
      R2_ACCOUNT_ID: '127.0.0.1:1/',
      R2_ACCESS_KEY_ID: createId(),
      R2_SECRET_ACCESS_KEY: createId(),
    });

    expect(code).toBe(1);
    expect(output).toContain('remise à neuf : demo-maternelle');
    expect(output).toMatch(/fichiers .* restent à retirer/);
    expect(output).not.toContain('127.0.0.1');
    expect(await contents(DEMO_SCHOOL_SLUGS)).toEqual(before);
  });

  it('takes no school from the command line', async () => {
    const before = await contents([...DEMO_SCHOOL_SLUGS, NEIGHBOUR]);

    const { code, output } = await run(['--slug', NEIGHBOUR]);

    expect(code).toBe(1);
    expect(output).toContain('Refus');
    expect(await contents([...DEMO_SCHOOL_SLUGS, NEIGHBOUR])).toEqual(before);
  });

  it('fails without telling a public log where the database is', async () => {
    const { code, output } = await run([], { DATABASE_URL: 'postgresql://127.0.0.1:1/nowhere' });

    expect(code).toBe(1);
    expect(output).toContain('PrismaClientInitializationError');
    expect(output).not.toMatch(/127\.0\.0\.1|nowhere/);
  });
});
