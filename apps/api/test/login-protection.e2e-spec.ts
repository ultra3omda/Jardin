/**
 * Signing in: what an answer gives away before the password is right, and who
 * wrong passwords shut out.
 *
 * Every attempt states the address it comes from, the way the proxy does.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import { UserRole, type User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type { Response } from 'supertest';
import { createId } from '@paralleldrive/cuid2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findFailedTries } from '../src/auth/login/failed-tries';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

const OTHER_PASSWORD = 'Another-Secret-2026';
const WRONG_PASSWORD = 'Not-The-Password-1';
const HOME = '198.51.100.10';
const ELSEWHERE = '203.0.113.20';
const TRIES_PER_ADDRESS = 10;
const TRIES_FROM_ANYWHERE = 50;
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const WAIT_MS = 15 * 60 * 1000;
const TIMED_ATTEMPTS = 5;
const TIME_TO_REACH_THE_LOCK_MS = 300;

interface Attempt {
  password?: string;
  tenantSlug?: string;
  from?: string;
}

/** Some of these tests sign in fifty times, and a password is slow to check on purpose. */
const MANY_SIGN_INS_MS = 30_000;

describe('Signing in (e2e)', () => {
  let harness: AccountsHarness;

  beforeAll(async () => {
    harness = await AccountsHarness.start('login-protection');
    (harness.app as NestExpressApplication).set('trust proxy', true);
  });

  afterAll(async () => {
    await harness.stop();
  });

  async function signIn(
    email: string,
    { password = FIXTURE_PASSWORD, tenantSlug, from = HOME }: Attempt = {},
  ): Promise<Response> {
    return harness.http
      .post('/api/auth/login')
      .set('X-Forwarded-For', from)
      .send({ email, password, tenantSlug });
  }

  async function failFrom(from: string, email: string, times: number, tenantSlug?: string) {
    for (let attempt = 0; attempt < times; attempt += 1) {
      const res = await signIn(email, { password: WRONG_PASSWORD, tenantSlug, from });
      expect(res.status).toBe(401);
    }
  }

  /** The same person known to several schools, with a password in each. */
  async function createInSchools(passwords: string[]): Promise<{ email: string; slugs: string[] }> {
    const email = harness.email('several');
    const slugs: string[] = [];
    for (const password of passwords) {
      const school = await harness.createSchool();
      await harness.createAccount(school.id, UserRole.PARENT, { email, password });
      slugs.push(school.slug);
    }
    return { email, slugs };
  }

  async function createAdmin(): Promise<User> {
    const school = await harness.createSchool();
    return harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
  }

  /** As if the tries made so far on an e-mail had been made that much earlier. */
  async function ageTries(email: string, byMs: number): Promise<void> {
    const tries = await harness.prisma.auditLog.findMany({
      where: { action: 'auth.login.failed', metadata: { path: ['email'], equals: email } },
      select: { id: true, createdAt: true },
    });
    for (const { id, createdAt } of tries) {
      await harness.prisma.auditLog.update({
        where: { id },
        data: { createdAt: new Date(createdAt.getTime() - byMs) },
      });
    }
  }

  describe('before the password is right', () => {
    it('answers the same for an address nobody uses, one school or several', async () => {
      const user = await createAdmin();
      const several = await createInSchools([FIXTURE_PASSWORD, FIXTURE_PASSWORD]);

      const answers = await Promise.all(
        [harness.email('nobody'), user.email, several.email].map((email) =>
          signIn(email, { password: WRONG_PASSWORD }),
        ),
      );

      const [unknown] = answers;
      expect(unknown!.status).toBe(401);
      for (const { status, body } of answers) {
        expect({ status, body }).toEqual({ status: 401, body: unknown!.body });
      }
    });

    it('takes as long for an address nobody uses', async () => {
      const cost = Number(process.env.BCRYPT_ROUNDS);
      const user = await createAdmin();
      await harness.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await bcrypt.hash(FIXTURE_PASSWORD, cost) },
      });
      const fastest = async (email: string): Promise<number> => {
        const times: number[] = [];
        for (let attempt = 0; attempt < TIMED_ATTEMPTS; attempt += 1) {
          const start = performance.now();
          await signIn(email, { password: WRONG_PASSWORD });
          times.push(performance.now() - start);
        }
        return Math.min(...times);
      };

      const known = await fastest(user.email);
      const unknown = await fastest(harness.email('nobody'));

      expect(unknown).toBeGreaterThan(known / 2);
    });
  });

  describe('an address known to several schools', () => {
    it('opens the only account the password fits', async () => {
      const { email, slugs } = await createInSchools([FIXTURE_PASSWORD, OTHER_PASSWORD]);

      const res = await signIn(email, { password: OTHER_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.tenant.slug).toBe(slugs[1]);
    });

    it('asks which school, naming only those the password fits', async () => {
      const { email, slugs } = await createInSchools([
        FIXTURE_PASSWORD,
        OTHER_PASSWORD,
        FIXTURE_PASSWORD,
      ]);

      const asked = await signIn(email);

      expect(asked.status).toBe(400);
      expect(asked.body.code).toBe('TENANT_SLUG_REQUIRED');
      expect([...asked.body.availableTenantSlugs].sort()).toEqual([slugs[0], slugs[2]].sort());
      // Their names too: nobody recognises their school by its code.
      const schools = await harness.prisma.tenant.findMany({
        where: { slug: { in: [slugs[0]!, slugs[2]!] } },
        select: { slug: true, name: true },
      });
      expect(asked.body.availableTenants).toHaveLength(2);
      expect(asked.body.availableTenants).toEqual(expect.arrayContaining(schools));

      const answered = await signIn(email, { tenantSlug: slugs[2] });
      expect(answered.status).toBe(200);
      expect(answered.body.tenant.slug).toBe(slugs[2]);
    });
  });

  describe('a platform account whose address a school also uses', () => {
    it('still signs in, and so does the account of the school', async () => {
      const owner = await harness.createAccount(null, UserRole.SUPER_ADMIN);
      const school = await harness.createSchool();
      await harness.createAccount(school.id, UserRole.PARENT, {
        email: owner.email,
        password: OTHER_PASSWORD,
      });

      const asOwner = await signIn(owner.email);
      const asParent = await signIn(owner.email, { password: OTHER_PASSWORD });

      expect([asOwner.status, asOwner.body.user?.role]).toEqual([200, UserRole.SUPER_ADMIN]);
      expect([asParent.status, asParent.body.user?.role]).toEqual([200, UserRole.PARENT]);
    });

    it('comes first when both have the same password', async () => {
      const owner = await harness.createAccount(null, UserRole.SUPER_ADMIN);
      const school = await harness.createSchool();
      await harness.createAccount(school.id, UserRole.PARENT, { email: owner.email });

      const plain = await signIn(owner.email);
      const throughSchool = await signIn(owner.email, { tenantSlug: school.slug });

      expect([plain.status, plain.body.user?.role]).toEqual([200, UserRole.SUPER_ADMIN]);
      expect([throughSchool.status, throughSchool.body.user?.role]).toEqual([200, UserRole.PARENT]);
    });

    it('is not hidden by a crowd of school accounts', async () => {
      const { email } = await createInSchools(Array.from({ length: 6 }, () => OTHER_PASSWORD));
      await harness.createAccount(null, UserRole.COMMERCIAL, { email });

      const res = await signIn(email);

      expect([res.status, res.body.user?.role]).toEqual([200, UserRole.COMMERCIAL]);
    });
  });

  describe('repeated wrong passwords', { timeout: MANY_SIGN_INS_MS }, () => {
    it('shut out the address they come from, and nobody else', async () => {
      const user = await createAdmin();
      await failFrom(ELSEWHERE, user.email, TRIES_PER_ADDRESS);

      const there = await signIn(user.email, { from: ELSEWHERE });
      const home = await signIn(user.email);

      expect([there.status, there.body.code]).toEqual([403, 'ACCOUNT_TEMPORARILY_LOCKED']);
      expect(home.status).toBe(200);
    });

    it('get the same answer for an address nobody uses', async () => {
      const user = await createAdmin();
      const unknown = harness.email('nobody');
      await failFrom(ELSEWHERE, user.email, TRIES_PER_ADDRESS);
      await failFrom(ELSEWHERE, unknown, TRIES_PER_ADDRESS);

      const known = await signIn(user.email, { password: WRONG_PASSWORD, from: ELSEWHERE });
      const nobody = await signIn(unknown, { password: WRONG_PASSWORD, from: ELSEWHERE });

      expect(known.status).toBe(403);
      expect({ status: nobody.status, body: nobody.body }).toEqual({
        status: known.status,
        body: known.body,
      });
    });

    it('do not tell who has an account when another school is named', async () => {
      const user = await createAdmin();
      const unknown = harness.email('nobody');
      const elsewhere = await harness.createSchool();
      await failFrom(ELSEWHERE, user.email, TRIES_PER_ADDRESS);
      await failFrom(ELSEWHERE, unknown, TRIES_PER_ADDRESS);

      const answers = await Promise.all(
        [user.email, unknown].map((email) =>
          signIn(email, {
            password: WRONG_PASSWORD,
            tenantSlug: elsewhere.slug,
            from: ELSEWHERE,
          }),
        ),
      );

      expect(answers.map(({ status }) => status)).toEqual([403, 403]);
    });

    it('do not tell when the person signs in from their own place', async () => {
      const user = await createAdmin();
      await failFrom(ELSEWHERE, user.email, TRIES_PER_ADDRESS);
      expect((await signIn(user.email)).status).toBe(200);

      const there = await signIn(user.email, { password: WRONG_PASSWORD, from: ELSEWHERE });

      expect(there.status).toBe(403);
    });

    it('are forgotten once the password was reset', async () => {
      const user = await createAdmin();
      await failFrom(HOME, user.email, TRIES_PER_ADDRESS);
      expect((await signIn(user.email)).status).toBe(403);

      await harness.http.post('/api/auth/password/forgot').send({ email: user.email }).expect(204);
      const token = await harness.tokenMailedTo(user.email);
      await harness.http
        .post('/api/auth/password/reset')
        .send({ token, newPassword: OTHER_PASSWORD })
        .expect(200);

      expect((await signIn(user.email, { password: OTHER_PASSWORD })).status).toBe(200);
    });

    it('are forgotten where the person signed in', async () => {
      const user = await createAdmin();
      for (let round = 0; round < 2; round += 1) {
        await failFrom(HOME, user.email, TRIES_PER_ADDRESS - 1);
        expect((await signIn(user.email)).status).toBe(200);
      }
    });

    it('shut out unusual addresses when they come from everywhere', async () => {
      const user = await createAdmin();
      expect((await signIn(user.email)).status).toBe(200);
      for (let i = 0; i < TRIES_FROM_ANYWHERE / TRIES_PER_ADDRESS; i += 1) {
        await failFrom(`203.0.113.${100 + i}`, user.email, TRIES_PER_ADDRESS);
      }

      const unusual = await signIn(user.email, { from: ELSEWHERE });
      const usual = await signIn(user.email);

      expect([unusual.status, unusual.body.code]).toEqual([403, 'ACCOUNT_TEMPORARILY_LOCKED']);
      expect(usual.status).toBe(200);
    });

    it('stop counting after a day', async () => {
      const user = await createAdmin();
      for (let i = 0; i < TRIES_FROM_ANYWHERE / TRIES_PER_ADDRESS; i += 1) {
        await failFrom(`203.0.113.${150 + i}`, user.email, TRIES_PER_ADDRESS);
      }
      await harness.prisma.auditLog.updateMany({
        where: { userId: user.id, action: 'auth.login.failed' },
        data: { createdAt: new Date(Date.now() - TWO_DAYS_MS) },
      });

      expect((await signIn(user.email, { from: ELSEWHERE })).status).toBe(200);
    });

    it('count against every school account tried', async () => {
      const { email, slugs } = await createInSchools([FIXTURE_PASSWORD, OTHER_PASSWORD]);
      await failFrom(ELSEWHERE, email, TRIES_PER_ADDRESS);

      const answers = await Promise.all([
        signIn(email, { tenantSlug: slugs[0], from: ELSEWHERE }),
        signIn(email, { tenantSlug: slugs[1], password: OTHER_PASSWORD, from: ELSEWHERE }),
        signIn(email, { from: ELSEWHERE }),
      ]);

      expect(answers.map(({ status }) => status)).toEqual([403, 403, 403]);
    });

    it('are not made good by somebody else whose account has the same e-mail', async () => {
      const { email, slugs } = await createInSchools([FIXTURE_PASSWORD, OTHER_PASSWORD]);
      const [school, schoolOfTheOther] = slugs;
      await failFrom(ELSEWHERE, email, TRIES_PER_ADDRESS - 1);
      expect((await signIn(email, { password: OTHER_PASSWORD, from: ELSEWHERE })).status).toBe(200);
      await failFrom(ELSEWHERE, email, 1);

      const plain = await signIn(email, { from: ELSEWHERE });
      const named = await signIn(email, { tenantSlug: school, from: ELSEWHERE });
      const theOther = await signIn(email, {
        password: OTHER_PASSWORD,
        tenantSlug: schoolOfTheOther,
        from: ELSEWHERE,
      });

      expect(plain.status).toBe(401);
      expect([named.status, named.body.code]).toEqual([403, 'ACCOUNT_TEMPORARILY_LOCKED']);
      expect(theOther.status).toBe(200);
    });

    it('from everywhere, shut out a place that only the other account is used to', async () => {
      const { email, slugs } = await createInSchools([FIXTURE_PASSWORD, OTHER_PASSWORD]);
      expect((await signIn(email, { password: OTHER_PASSWORD, from: ELSEWHERE })).status).toBe(200);
      for (let i = 0; i < TRIES_FROM_ANYWHERE / TRIES_PER_ADDRESS; i += 1) {
        await failFrom(`203.0.113.${200 + i}`, email, TRIES_PER_ADDRESS);
      }

      const plain = await signIn(email, { from: ELSEWHERE });
      const named = await signIn(email, { tenantSlug: slugs[0], from: ELSEWHERE });
      const theOther = await signIn(email, { password: OTHER_PASSWORD, from: ELSEWHERE });

      expect([plain.status, named.status, theOther.status]).toEqual([401, 403, 200]);
    });

    it('from a single address, never shut the person out elsewhere, and end up shutting it out for the day', async () => {
      const user = await createAdmin();
      for (let i = 0; i < TRIES_FROM_ANYWHERE / TRIES_PER_ADDRESS; i += 1) {
        await failFrom(ELSEWHERE, user.email, TRIES_PER_ADDRESS);
        await ageTries(user.email, WAIT_MS);
      }

      const there = await signIn(user.email, { from: ELSEWHERE });
      const unusual = await signIn(user.email, { from: HOME });

      expect([there.status, there.body.code]).toEqual([403, 'ACCOUNT_TEMPORARILY_LOCKED']);
      expect(unusual.status).toBe(200);
    });
  });

  it('reads the latest wrong passwords only, however many places sent some all day', async () => {
    const email = harness.email('tried-all-day');
    const now = Date.now();
    const tries = (ip: string, count: number, firstMinutesAgo = 0) =>
      Array.from({ length: count }, (_, index) => ({
        id: createId(),
        action: 'auth.login.failed',
        resource: 'auth',
        ip,
        metadata: { email },
        createdAt: new Date(now - (firstMinutesAgo + index) * 60_000),
      }));
    const others = Array.from({ length: 30 }, (_, index) => `203.0.113.${index + 1}`);
    await harness.prisma.auditLog.createMany({
      data: [...tries(HOME, 200), ...others.flatMap((ip, index) => tries(ip, 40, index))],
    });

    const read = await findFailedTries(harness.prisma, {
      email,
      place: HOME,
      since: new Date(now - TWO_DAYS_MS),
      here: 50,
      elsewhere: 60,
      perOtherPlace: 10,
    });

    const minutesAgo = (ip: string) =>
      read
        .filter((one) => one.ip === ip)
        .map(({ createdAt }) => Math.round((now - createdAt.getTime()) / 60_000))
        .sort((a, b) => a - b);
    expect(read).toHaveLength(50 + 60);
    expect(minutesAgo(HOME)).toEqual(Array.from({ length: 50 }, (_, index) => index));
    expect(minutesAgo(others[0]!)).toEqual(Array.from({ length: 10 }, (_, index) => index));
    expect(minutesAgo(others[29]!)).toEqual([]);
  });

  it('opens no session with a password replaced meanwhile', async () => {
    const user = await createAdmin();
    let commit: () => void = () => undefined;
    const untilReleased = new Promise<void>((resolve) => (commit = resolve));
    const passwordHash = await bcrypt.hash(OTHER_PASSWORD, 4);
    const change = harness.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await untilReleased;
    });

    const signingIn = signIn(user.email);
    await new Promise((resolve) => setTimeout(resolve, TIME_TO_REACH_THE_LOCK_MS));
    commit();
    await change;

    expect((await signingIn).status).toBe(401);
    expect(await harness.prisma.refreshToken.count({ where: { userId: user.id } })).toBe(0);
  });
});
