/**
 * What the server removes every night: the sessions and the links that ended long ago, and the
 * traces of the renewals. The sessions are really opened and renewed by the API, then made older.
 */
import { execFile } from 'node:child_process';
import { join } from 'node:path';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { createId } from '@paralleldrive/cuid2';
import { PrismaClient, type User, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { purgeOldSessions } from '../src/auth/retention/purge-old-sessions';
import { generateRefreshToken, hashRefreshToken } from '../src/auth/utils/token.utils';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

const SCRIPT = ['--import', 'tsx', 'scripts/purge-old-sessions.ts'];
const DAY_MS = 24 * 60 * 60_000;
const [HOME, ELSEWHERE] = ['198.51.100.10', '203.0.113.20'];
const NOTHING = { sessionTokens: 0, addressLinks: 0, passwordLinks: 0, renewalTraces: 0 };
/** What the journal says of an account beside its renewals. */
const OTHER_TRACES = [
  'auth.login.success',
  'auth.logout',
  'auth.password.reset',
  'auth.refresh.account_closed',
  'auth.refresh.revoked_token',
  'auth.token_reuse_detected',
  'student.deleted',
];

const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

describe('The nightly removal of old sessions (e2e)', () => {
  let harness: AccountsHarness;
  let user: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('purge-old-sessions');
    (harness.app as NestExpressApplication).set('trust proxy', true);
  });

  beforeEach(async () => {
    // Whatever the tests before this one left, so that the counts are only about this one.
    await purgeOldSessions(harness.prisma);
    const school = await harness.createSchool();
    user = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
  });

  afterAll(() => harness.stop());

  /** As if everything the account did so far had been done that many days earlier. */
  async function daysPass(days: number): Promise<void> {
    await harness.prisma.$executeRaw`
      UPDATE "refresh_tokens" SET
        "createdAt" = "createdAt" - ${days} * interval '1 day',
        "expiresAt" = "expiresAt" - ${days} * interval '1 day',
        "revokedAt" = "revokedAt" - ${days} * interval '1 day'
      WHERE "userId" = ${user.id}`;
    await harness.prisma.$executeRaw`
      UPDATE "audit_logs" SET "createdAt" = "createdAt" - ${days} * interval '1 day'
      WHERE "userId" = ${user.id}`;
  }

  async function renew(refreshToken: string): Promise<string> {
    const { body } = await harness.refresh(refreshToken).expect(200);
    return body.refreshToken;
  }

  /** On a phone, used again 42 and 22 days ago: its first token ended 32 days ago. */
  async function openedTwoMonthsAgo(): Promise<{ first: string; last: string }> {
    const { refreshToken: first } = await harness.login(user);
    await daysPass(20);
    const second = await renew(first);
    await daysPass(20);
    const last = await renew(second);
    await daysPass(22);
    return { first, last };
  }

  /** A session, a link to confirm the address and one to choose a password, all with that token. */
  async function ended(owner: User, daysSince: number, isUsed = false): Promise<string> {
    const { prisma } = harness;
    const token = generateRefreshToken();
    const usedAt = isUsed ? daysAgo(daysSince + 1) : null;
    const common = () => ({
      id: createId(),
      userId: owner.id,
      tokenHash: hashRefreshToken(token),
      expiresAt: daysAgo(daysSince),
    });
    await prisma.refreshToken.create({
      data: { ...common(), tenantId: owner.tenantId, revokedAt: usedAt },
    });
    await prisma.emailVerificationToken.create({ data: { ...common(), consumedAt: usedAt } });
    await prisma.passwordResetToken.create({ data: { ...common(), consumedAt: usedAt } });
    return token;
  }

  const trace = (action: string, createdAt: Date, ip = HOME) => ({
    id: createId(),
    tenantId: user.tenantId,
    userId: user.id,
    action,
    resource: 'auth',
    ip,
    createdAt,
  });

  const actionsKept = async (): Promise<string[]> => {
    const rows = await harness.prisma.auditLog.findMany({ where: { userId: user.id } });
    return rows.map(({ action }) => action).sort();
  };

  it('takes what ended more than 30 days ago, used or not, in every school', async () => {
    const elsewhere = await harness.createSchool();
    const owners = [
      user,
      await harness.createAccount(elsewhere.id, UserRole.PARENT),
      await harness.createAccount(null, UserRole.SUPER_ADMIN),
    ];
    for (const owner of owners) {
      for (const isUsed of [true, false]) {
        await ended(owner, 31, isUsed);
        await ended(owner, 29, isUsed);
      }
    }

    const removed = await purgeOldSessions(harness.prisma);

    expect(removed).toEqual({ ...NOTHING, sessionTokens: 6, addressLinks: 6, passwordLinks: 6 });
    const where = { userId: { in: owners.map(({ id }) => id) }, expiresAt: { gt: daysAgo(30) } };
    expect(await harness.prisma.refreshToken.count({ where })).toBe(6);
    expect(await harness.prisma.emailVerificationToken.count({ where })).toBe(6);
    expect(await harness.prisma.passwordResetToken.count({ where })).toBe(6);
    expect(await purgeOldSessions(harness.prisma)).toEqual(NOTHING);
  });

  it('lets a session in use go on without its first tokens', async () => {
    const { first, last } = await openedTwoMonthsAgo();
    const before = await harness.refresh(first).expect(401);

    const { sessionTokens } = await purgeOldSessions(harness.prisma);

    expect(sessionTokens).toBe(1);
    const after = await harness.refresh(first).expect(401);
    expect(after.body).toEqual(before.body);
    await renew(await renew(last));
    const open = { userId: user.id, revokedAt: null };
    expect(await harness.prisma.refreshToken.count({ where: open })).toBe(1);
  });

  it('still notices a token stolen from a session in use', async () => {
    const { last } = await openedTwoMonthsAgo();
    const current = await renew(await renew(last));
    await daysPass(1);
    expect(await purgeOldSessions(harness.prisma)).toMatchObject({ sessionTokens: 1 });

    await harness.refresh(last).expect(401);

    await harness.refresh(current).expect(401);
    expect(await actionsKept()).toContain('auth.token_reuse_detected');
  });

  it('lets an old link say for 30 days that it has expired', async () => {
    const [recent, old] = [await ended(user, 29), await ended(user, 31)];
    const follow = async (path: string, token: string, more = {}): Promise<string> => {
      const link = harness.http.post(`/api/auth/${path}`).send({ token, ...more });
      return (await link.expect(400)).body.code;
    };

    await purgeOldSessions(harness.prisma);

    const newPassword = 'Another-Secret-2026';
    expect([
      await follow('email/verify', recent),
      await follow('email/verify', old),
      await follow('password/reset', recent, { newPassword }),
      await follow('password/reset', old, { newPassword }),
    ]).toEqual([
      'EMAIL_VERIFICATION_TOKEN_EXPIRED',
      'EMAIL_VERIFICATION_TOKEN_UNKNOWN',
      'PASSWORD_RESET_TOKEN_EXPIRED',
      'PASSWORD_RESET_TOKEN_UNKNOWN',
    ]);
  });

  it('takes the traces of the renewals after 90 days', async () => {
    const { refreshToken } = await harness.login(user);
    // Two pages of one browser, renewed together: the second leaves a trace of its own.
    await renew(refreshToken);
    await renew(refreshToken);

    await daysPass(89);
    expect(await purgeOldSessions(harness.prisma)).toMatchObject({ renewalTraces: 0 });
    await daysPass(2);
    expect(await purgeOldSessions(harness.prisma)).toMatchObject({ renewalTraces: 2 });

    expect(await actionsKept()).toEqual(['auth.login.success']);
  });

  it('touches neither the rest of the journal nor the invitations', async () => {
    const longAgo = daysAgo(400);
    const { prisma } = harness;
    await prisma.auditLog.createMany({ data: OTHER_TRACES.map((one) => trace(one, longAgo)) });
    const { id } = await prisma.inviteToken.create({
      data: {
        id: createId(),
        tokenHash: createId(),
        intendedRole: UserRole.SCHOOL_ADMIN,
        createdById: user.id,
        expiresAt: longAgo,
      },
    });

    expect(await purgeOldSessions(prisma)).toEqual(NOTHING);

    expect(await actionsKept()).toEqual(OTHER_TRACES);
    expect(await prisma.inviteToken.count({ where: { id } })).toBe(1);
  });

  it('keeps the places that the sign-in page knows the owner by', async () => {
    const attack = Array.from({ length: 50 }, (_, index) => ({
      ...trace('auth.login.failed', new Date(), `203.0.113.${100 + (index % 5)}`),
      metadata: { email: user.email },
    }));
    const visit = trace('auth.refresh', daysAgo(89), HOME);
    await harness.prisma.auditLog.createMany({ data: [visit, ...attack] });
    await purgeOldSessions(harness.prisma);
    const signInFrom = (ip: string) =>
      harness.http
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: user.email, password: FIXTURE_PASSWORD });

    await signInFrom(ELSEWHERE).expect(403);
    await signInFrom(HOME).expect(200);
  });

  it('takes thousands of rows by turns, each statement on its own', async () => {
    const rows = 20_001;
    await harness.prisma.$executeRaw`
      INSERT INTO "refresh_tokens" ("id", "userId", "tenantId", "tokenHash", "expiresAt")
      SELECT ${user.id} || n, ${user.id}, ${user.tenantId}, ${user.id} || n, ${daysAgo(31)}
      FROM generate_series(1, ${rows}::int) AS n`;
    const db = new PrismaClient({ log: [{ emit: 'event', level: 'query' }] });
    const statements: string[] = [];
    db.$on('query', ({ query }) => statements.push(query));

    const { sessionTokens } = await purgeOldSessions(db).finally(() => db.$disconnect());

    const removals = statements.filter((one) => one.includes('DELETE FROM "refresh_tokens"'));
    expect([sessionTokens, removals.length]).toEqual([rows, 3]);
    expect(statements.filter((one) => /BEGIN|COMMIT/.test(one))).toEqual([]);
  });

  describe('as the server starts it', () => {
    const run = (args: string[] = [], more: Record<string, string> = {}) =>
      new Promise<{ code: unknown; output: string }>((resolve) => {
        const env = { ...process.env, NODE_ENV: 'production', ...more };
        const options = { cwd: join(__dirname, '..'), env };
        execFile(process.execPath, [...SCRIPT, ...args], options, (error, stdout, stderr) =>
          resolve({ code: error?.code ?? 0, output: `${stdout}\n${stderr}` }),
        );
      });
    const countsIn = (output: string) => output.match(/(?<= : )\d+/g)?.map(Number);

    it('says how many rows went, and nothing about anybody', async () => {
      await ended(user, 31, true);
      await ended(user, 40);
      const visits = [91, 92, 93].map((days) => trace('auth.refresh', daysAgo(days)));
      await harness.prisma.auditLog.createMany({ data: visits });

      const [first, second] = [await run(), await run()];

      expect([first.code, second.code], first.output).toEqual([0, 0]);
      expect(countsIn(first.output)).toEqual([2, 2, 2, 3]);
      expect(countsIn(second.output)).toEqual([0, 0, 0, 0]);
    });

    it('takes no argument', async () => {
      await ended(user, 31);

      const { code, output } = await run(['--days', '1']);

      expect(code).toBe(1);
      expect(output).toContain('Refus');
      expect(await harness.prisma.refreshToken.count({ where: { userId: user.id } })).toBe(1);
    });

    it('fails without telling a public log where the database is', async () => {
      const { code, output } = await run([], { DATABASE_URL: 'postgresql://127.0.0.1:1/nowhere' });

      expect(code).toBe(1);
      expect(output).toContain('PrismaClientInitializationError');
      expect(output).not.toMatch(/127\.0\.0\.1|nowhere/);
    });
  });
});
