/**
 * Integration — the two scripts run on the server to give an access back: to the
 * director of a school, and to the platform itself. What they print ends in a
 * public log.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

import { UserRole, type Tenant, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { resetSuperAdminPassword, setDirectorPassword } from '../src/admin/maintenance/passwords';
import { type MaintenanceTools, openMaintenance } from '../src/admin/maintenance/tools';
import { PasswordLinksService } from '../src/auth/core/password-links.service';
import { AccountsHarness, FIXTURE_PASSWORD, type TestSession } from './support/accounts-harness';

const API = join(__dirname, '..');
const HOUR_MS = 60 * 60 * 1000;

/** Runs a script as the server does. */
function run(script: string, args: string[], env: Record<string, string>) {
  return new Promise<{ code: number; output: string }>((resolve) => {
    execFile(
      process.execPath,
      ['node_modules/tsx/dist/cli.mjs', `scripts/${script}.ts`, ...args],
      { cwd: API, env: { ...process.env, ...env } },
      (error, stdout, stderr) =>
        resolve({ code: error ? Number(error.code) : 0, output: stdout + stderr }),
    );
  });
}

describe('Giving an access back from the server (e2e)', () => {
  let harness: AccountsHarness;
  let tools: MaintenanceTools;
  const touched: string[] = [];

  beforeAll(async () => {
    harness = await AccountsHarness.start('maintenance');
    tools = openMaintenance();
  });

  afterAll(async () => {
    for (const accountId of touched) {
      await harness.prisma.auditLog.deleteMany({ where: aboutAccount(accountId) });
    }
    await tools.prisma.$disconnect();
    await harness.stop();
  });

  const aboutAccount = (accountId: string) => ({
    metadata: { path: ['accountId'], equals: accountId },
  });

  /** The traces of what was done to an account, forgotten when the spec ends. */
  const tracesOf = (accountId: string) => {
    touched.push(accountId);
    return harness.prisma.auditLog.findMany({ where: aboutAccount(accountId) });
  };

  const signIn = (email: string, password: string) =>
    harness.http.post('/api/auth/login').send({ email, password });

  describe('to the director of a school', () => {
    let school: Tenant;
    let director: User;

    beforeEach(async () => {
      school = await harness.createSchool();
      director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN, {
        emailVerifiedAt: null,
        expoPushToken: 'ExponentPushToken[lost-phone]',
      });
    });

    const give = (email: string, password: string = randomUUID(), slug = school.slug) =>
      setDirectorPassword(tools, { slug, email, password });

    it('opens the account with the new password', async () => {
      const password = randomUUID();

      const { accountId } = await give(` ${director.email.toUpperCase()} `, password);

      expect(accountId).toBe(director.id);
      expect((await signIn(director.email, password)).status).toBe(200);
      expect((await signIn(director.email, FIXTURE_PASSWORD)).status).toBe(401);
    });

    it('leaves out the spaces that a copy and paste brings around it', async () => {
      const password = randomUUID();

      await give(director.email, ` ${password}  `);

      expect((await signIn(director.email, password)).status).toBe(200);
    });

    it('signs every device out, and ends the links sent before', async () => {
      await harness.prisma.user.update({
        where: { id: director.id },
        data: { emailVerifiedAt: new Date() },
      });
      const session = await harness.login(director);
      const link = await harness.moduleRef
        .get(PasswordLinksService)
        .mintFor({ ...director, tenantSlug: school.slug }, HOUR_MS);

      await give(director.email);

      expect((await harness.refresh(session.refreshToken)).status).toBe(401);
      const reset = await harness.http
        .post('/api/auth/password/reset')
        .send({ token: new URL(link!).searchParams.get('token'), newPassword: randomUUID() });
      expect(reset.body.code).toBe('PASSWORD_RESET_TOKEN_CONSUMED');
      const after = await harness.prisma.user.findUniqueOrThrow({ where: { id: director.id } });
      expect(after.expoPushToken).toBeNull();
      expect(after.passwordChangedAt?.getTime()).toBeGreaterThan(director.createdAt.getTime());
    });

    it('leaves a trace in the journal of the school, without the password', async () => {
      const password = randomUUID();

      await give(director.email, password);

      const traces = await tracesOf(director.id);
      expect(traces).toMatchObject([
        {
          action: 'ops.tenant_admin.password_set',
          resource: 'user',
          tenantId: school.id,
          userId: null,
          metadata: { accountId: director.id, role: 'SCHOOL_ADMIN', operator: 'maintenance' },
        },
      ]);
      expect(JSON.stringify(traces)).not.toContain(password);
      expect(JSON.stringify(traces)).not.toContain(director.email);
    });

    it('touches no other account, and says why without naming anybody', async () => {
      const elsewhere = await harness.createSchool();
      const others = await Promise.all([
        harness.createAccount(school.id, UserRole.TEACHER),
        harness.createAccount(school.id, UserRole.SCHOOL_ADMIN, { deletedAt: new Date() }),
        harness.createAccount(elsewhere.id, UserRole.SCHOOL_ADMIN),
      ]);
      const emails = [...others.map(({ email }) => email), harness.email('nobody')];

      for (const email of emails) {
        const refusal = await give(email).then(
          () => 'accepted',
          ({ message }: Error) => message,
        );
        expect(refusal).toMatch(/^Aucun compte de direction ouvert à cette adresse/);
        expect(refusal).not.toContain(email);
      }

      for (const before of others) {
        expect(await harness.prisma.user.findUnique({ where: { id: before.id } })).toEqual(before);
        expect(await tracesOf(before.id)).toEqual([]);
      }
      expect(await harness.prisma.user.count({ where: { email: emails.at(-1) } })).toBe(0);
    });

    it('refuses a password too short or too long, and a school that does not exist', async () => {
      for (const refused of ['x'.repeat(11), ` ${'x'.repeat(10)} `, 'x'.repeat(129)]) {
        await expect(give(director.email, refused)).rejects.toThrow(/de 12 à 128 caractères/);
      }
      await expect(give(director.email, randomUUID(), 'nulle-part')).rejects.toThrow(
        /Aucune école/,
      );
      await harness.prisma.tenant.update({
        where: { id: school.id },
        data: { deletedAt: new Date() },
      });
      await expect(give(director.email)).rejects.toThrow(/Aucune école/);
      expect(await tracesOf(director.id)).toEqual([]);
    });

    it('prints what was done and the id of the account, nothing else about them', async () => {
      const password = randomUUID();
      const args = ['--slug', school.slug, '--email', director.email];

      const { code, output } = await run('set-tenant-admin-password', args, {
        ADMIN_PASSWORD: password,
        OPERATOR: 'somebody',
      });

      expect(output).toContain(director.id);
      for (const secret of [password, director.email, school.name, school.slug]) {
        expect(output).not.toContain(secret);
      }
      expect(code).toBe(0);
      expect((await signIn(director.email, password)).status).toBe(200);
      // Who started it is only written in the journal.
      expect(await tracesOf(director.id)).toMatchObject([{ metadata: { operator: 'somebody' } }]);
    }, 30_000);

    it('ends in failure when nothing was done, and still names nobody', async () => {
      const email = harness.email('nobody');

      const { code, output } = await run(
        'set-tenant-admin-password',
        ['--slug', school.slug, '--email', email],
        { ADMIN_PASSWORD: randomUUID() },
      );

      expect(code).toBe(1);
      expect(output).toMatch(/Aucun compte de direction ouvert/);
      expect(output).not.toContain(email);
    }, 30_000);
  });

  describe('to the platform', () => {
    it('gives the account its new password, and signs every device out', async () => {
      const owner = await harness.createAccount(null, UserRole.SUPER_ADMIN);
      const session: TestSession = await harness.login(owner);
      const password = randomUUID();

      const done = await resetSuperAdminPassword(tools, { email: owner.email, password });

      expect(done).toEqual({ accountId: owner.id, isNew: false });
      expect((await harness.refresh(session.refreshToken)).status).toBe(401);
      expect((await signIn(owner.email, password)).status).toBe(200);
      expect(await tracesOf(owner.id)).toMatchObject([
        {
          action: 'ops.super_admin.password_reset',
          tenantId: null,
          userId: null,
          metadata: { accountId: owner.id, isNew: false, operator: 'maintenance' },
        },
      ]);
    });

    it('opens the account again, or creates it: nobody else can', async () => {
      const closed = await harness.createAccount(null, UserRole.SUPER_ADMIN, {
        deletedAt: new Date(),
      });
      const email = harness.email('platform');
      const password = randomUUID();

      await resetSuperAdminPassword(tools, { email: closed.email, password });
      const created = await resetSuperAdminPassword(tools, { email, password });

      expect(created.isNew).toBe(true);
      expect((await signIn(closed.email, password)).status).toBe(200);
      expect((await signIn(email, password)).body.user.role).toBe('SUPER_ADMIN');
      expect(await tracesOf(created.accountId)).toHaveLength(1);
      expect(await tracesOf(closed.id)).toHaveLength(1);
    });

    it('leaves the account of a sales agent alone', async () => {
      const agent = await harness.createAccount(null, UserRole.COMMERCIAL);

      await expect(
        resetSuperAdminPassword(tools, { email: agent.email, password: randomUUID() }),
      ).rejects.toThrow(/commercial/);

      expect(await harness.prisma.user.count({ where: { email: agent.email } })).toBe(1);
    });

    it('refuses a password made of spaces: one made up in its place would be printed', async () => {
      const owner = await harness.createAccount(null, UserRole.SUPER_ADMIN);

      const refused = await run('reset-super-admin-password', [], {
        SUPER_ADMIN_EMAIL: owner.email,
        SUPER_ADMIN_NEW_PASSWORD: ' '.repeat(12),
      });

      expect(refused).toEqual({
        code: 1,
        output: 'Le mot de passe doit contenir de 12 à 128 caractères.\n',
      });
      expect(await tracesOf(owner.id)).toHaveLength(0);
    }, 60_000);

    it('prints a password only when it made it up', async () => {
      const owner = await harness.createAccount(null, UserRole.SUPER_ADMIN);
      const chosen = randomUUID();

      const given = await run('reset-super-admin-password', [], {
        SUPER_ADMIN_EMAIL: owner.email,
        SUPER_ADMIN_NEW_PASSWORD: chosen,
      });
      const generated = await run('reset-super-admin-password', [], {
        SUPER_ADMIN_EMAIL: owner.email,
        SUPER_ADMIN_NEW_PASSWORD: '',
      });

      expect(given.output).toContain(owner.id);
      expect(given.output).not.toContain(chosen);
      expect(given.output + generated.output).not.toContain(owner.email);
      const password = /^\s*Mot de passe : (\S+)$/m.exec(generated.output)?.[1] ?? '';
      expect((await signIn(owner.email, password)).status).toBe(200);
      expect(await tracesOf(owner.id)).toHaveLength(2);
    }, 60_000);
  });
});
