/**
 * The seed as it is started by `prisma db seed`: on a developer's machine, in the
 * preproduction, and in production by the maintenance task.
 */
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import {
  isCnssNumber,
  isIdCardNumber,
  isRib,
  missingFromEmployeeFile,
  missingFromEmployer,
} from '@ecole-saas/shared';
import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { removeSalesContent } from '../prisma/demo/sales-content';
import { DEMO_SCHOOL_SLUGS } from '../src/demo-login/demo-login.tenants';
import { FIXTURE_PASSWORD } from './support/accounts-harness';
import { deleteSchools } from './support/delete-schools';
import { contentOf } from './support/school-content';

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 });

const API_DIR = join(__dirname, '..');
const DAY_MS = 24 * 60 * 60 * 1000;

const db = new PrismaClient();
const SALES_AGENT = { tenantId: null, role: UserRole.COMMERCIAL, email: 'commercial@klasso.tn' };
const PROSPECTS = {
  action: { in: ['demo.requested', 'demo.status_changed'] },
  metadata: { path: ['requestId'], string_starts_with: 'dr_seed_' },
};

/** Runs the command that `package.json` gives to Prisma; its output goes to a public log. */
function seed(env: Record<string, string>): Promise<string> {
  const { prisma } = JSON.parse(readFileSync(join(API_DIR, 'package.json'), 'utf8')) as {
    prisma: { seed: string };
  };
  const [tool, ...args] = prisma.seed.split(' ');
  const bin = createRequire(__filename).resolve(`${tool}/dist/bin`);
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      [bin, ...args],
      { cwd: API_DIR, env: { ...process.env, DEMO_PASSWORD: FIXTURE_PASSWORD, ...env } },
      (error, stdout, stderr) =>
        error ? reject(new Error(`${stdout}\n${stderr}`)) : resolve(`${stdout}\n${stderr}`),
    );
  });
}

const demoContents = async () => {
  const contents = [];
  for (const slug of DEMO_SCHOOL_SLUGS) {
    const { id } = await db.tenant.findUniqueOrThrow({ where: { slug } });
    contents.push(await contentOf(db, id));
  }
  return contents;
};

async function removeSeeded(): Promise<void> {
  const schools = await db.tenant.findMany({
    where: { slug: { in: [...DEMO_SCHOOL_SLUGS, 'demo-lycee-avenir'] } },
    select: { id: true },
  });
  await deleteSchools(
    db,
    schools.map(({ id }) => id),
  );
  await removeSalesContent(db);
}

describe('The seed (e2e)', () => {
  let output: string;

  beforeAll(async () => {
    await removeSeeded();
    output = await seed({ SEED_NOW: '2026-12-23T02:30:00.000Z' });
  });

  afterAll(async () => {
    await removeSeeded();
    await db.$disconnect();
  });

  it('opens both demo schools on the day it runs, with an account the team can sign in to', async () => {
    for (const slug of DEMO_SCHOOL_SLUGS) {
      const school = await db.tenant.findUniqueOrThrow({
        where: { slug },
        include: { classes: true, users: { where: { email: { startsWith: 'admin@' } } } },
      });
      expect(new Set(school.classes.map(({ schoolYear }) => schoolYear))).toEqual(
        new Set(['2026-2027']),
      );
      expect(await bcrypt.compare(FIXTURE_PASSWORD, school.users[0].passwordHash)).toBe(true);
    }
  });

  it('shows no contribution, tax nor certificate that Klasso does not work out or keep', async () => {
    const ofTheDemos = { tenant: { slug: { in: [...DEMO_SCHOOL_SLUGS] } } };
    const lines = await db.payslipComponent.findMany({ where: ofTheDemos });
    const leaves = await db.leaveRequest.findMany({ where: ofTheDemos });

    expect(new Set(lines.map(({ label }) => label))).toEqual(new Set(['Prime de transport']));
    expect(leaves.length).toBeGreaterThan(0);
    expect(leaves.filter(({ reason }) => /certificat|joint/i.test(reason ?? ''))).toEqual([]);
  });

  it('writes the legal files as a school would, one of them still waiting for its papers', async () => {
    for (const slug of DEMO_SCHOOL_SLUGS) {
      const tenant = await db.tenant.findUniqueOrThrow({
        where: { slug },
        include: { employerProfile: true, employeeFiles: true },
      });
      const { address, employerProfile, employeeFiles } = tenant;
      expect(missingFromEmployer({ ...employerProfile, address })).toEqual([]);
      const lacking = employeeFiles.map(missingFromEmployeeFile).filter(({ length }) => length > 0);
      expect(lacking).toEqual([['idCardNumber', 'cnssNumber', 'rib']]);
      const complete = employeeFiles.filter(({ rib }) => rib);
      expect(complete.length).toBe(employeeFiles.length - 1);
      for (const { idCardNumber, cnssNumber, rib } of complete) {
        expect([isIdCardNumber(idCardNumber!), isCnssNumber(cnssNumber!), isRib(rib!)]).toEqual([
          true,
          true,
          true,
        ]);
      }
    }
  });

  it('gives every environment the offers of Klasso and its own super-admin', async () => {
    expect(await db.subscriptionPlan.count({ where: { active: true } })).toBeGreaterThanOrEqual(6);
    const admins = await db.user.findMany({
      where: { tenantId: null, role: UserRole.SUPER_ADMIN, email: 'support@klasso.tn' },
    });
    expect(admins).toHaveLength(1);
  });

  it('says what it did, and never the password', () => {
    expect(output).toContain('demo-ecole');
    expect(output).toContain('demo-maternelle');
    expect(output).not.toContain(FIXTURE_PASSWORD);
    expect(output).not.toMatch(/password|mot de passe/i);
  });

  it('invents no prospect and no contract unless it is asked to', async () => {
    expect(await db.auditLog.count({ where: PROSPECTS })).toBe(0);
    expect(await db.user.count({ where: SALES_AGENT })).toBe(0);
    expect(await db.contract.count({ where: { reference: 'KL-2026-DEMO' } })).toBe(0);
  });

  it('gives the sales team recent prospects when it is asked to, and changes no demo school', async () => {
    const before = await demoContents();

    const asked = { SEED_NOW: '2026-12-23T02:30:00.000Z', SEED_DEMO_CONTENT: 'true' };
    await seed(asked);

    expect(await demoContents()).toEqual(before);
    const now = new Date(asked.SEED_NOW).getTime();
    const requests = await db.auditLog.findMany({
      where: { ...PROSPECTS, action: 'demo.requested' },
    });
    expect(requests.length).toBeGreaterThanOrEqual(4);
    for (const { createdAt, metadata } of requests) {
      // Reserved by the standards: such an address belongs to nobody.
      expect((metadata as { email: string }).email).toMatch(/\.example$/);
      expect(now - createdAt.getTime()).toBeGreaterThan(0);
      expect(now - createdAt.getTime()).toBeLessThan(30 * DAY_MS);
    }
    const contract = await db.contract.findFirstOrThrow({ where: { reference: 'KL-2026-DEMO' } });
    expect(contract.signedAt.getTime()).toBeLessThan(now);
    expect(contract.endDate?.getTime()).toBeGreaterThan(now);
    expect(await db.user.count({ where: SALES_AGENT })).toBe(1);

    await removeSalesContent(db);

    expect(await db.auditLog.count({ where: PROSPECTS })).toBe(0);
    expect(await db.user.count({ where: SALES_AGENT })).toBe(0);
    expect(await db.contract.count({ where: { reference: 'KL-2026-DEMO' } })).toBe(0);
  });

  it('does not tell a public log where the database is when it cannot reach it', async () => {
    const nowhere = 'postgresql://127.0.0.1:1/nowhere';

    const failure = seed({ NODE_ENV: 'production', DATABASE_URL: nowhere });

    await expect(failure).rejects.toThrow(/PrismaClientInitializationError/);
    await expect(failure).rejects.not.toThrow(/127\.0\.0\.1|nowhere/);
  });
});
