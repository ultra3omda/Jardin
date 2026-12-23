/**
 * Closing one's own account cannot be undone from the outside: it takes the
 * password, not just an open session, and nobody may leave a school — or the
 * platform — without anyone to run it.
 */
import { UserRole, type Tenant, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness, FIXTURE_PASSWORD, type TestSession } from './support/accounts-harness';

const PUSH_TOKEN = 'ExponentPushToken[own-account-removal]';
/** Enough rounds for a race between two requests to show up. */
const RACE_ROUNDS = 8;

describe('Closing one’s own account (e2e)', () => {
  let harness: AccountsHarness;
  let school: Tenant;

  beforeAll(async () => {
    harness = await AccountsHarness.start('own-account');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    school = await harness.createSchool();
  });

  function leave(
    { accessToken }: TestSession,
    body: object = { currentPassword: FIXTURE_PASSWORD },
  ) {
    return harness.http
      .post('/api/users/me/delete')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body);
  }

  async function isOpen({ id }: User): Promise<boolean> {
    const row = await harness.prisma.user.findUniqueOrThrow({ where: { id } });
    return row.deletedAt === null;
  }

  /** What the audit log keeps of an account, but for its sign-ins. */
  async function traceOf({ id }: User): Promise<string[]> {
    const rows = await harness.prisma.auditLog.findMany({
      where: { userId: id, resource: { in: ['user', 'auth'] }, action: { startsWith: 'users.' } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(({ action }) => action);
  }

  it('ends every session, forgets the phone and the links sent to choose a password', async () => {
    const parent = await harness.createAccount(school.id, UserRole.PARENT, {
      expoPushToken: PUSH_TOKEN,
    });
    await harness.http.post('/api/auth/password/forgot').send({ email: parent.email }).expect(204);
    await harness.tokenMailedTo(parent.email);
    const session = await harness.login(parent);
    const other = await harness.login(parent);

    await leave(session).expect(204);

    await harness.refresh(session.refreshToken).expect(401);
    await harness.refresh(other.refreshToken).expect(401);
    const row = await harness.prisma.user.findUniqueOrThrow({ where: { id: parent.id } });
    expect(row.deletedAt).not.toBeNull();
    expect(row.expoPushToken).toBeNull();
    const linksLeft = { userId: parent.id, consumedAt: null };
    expect(await harness.prisma.passwordResetToken.count({ where: linksLeft })).toBe(0);
    expect(await traceOf(parent)).toEqual(['users.soft_deleted']);
  });

  describe('takes the password', () => {
    it.each([
      ['none', {}],
      ['an empty one', { currentPassword: '' }],
    ])('refuses a request with %s', async (_, body) => {
      const teacher = await harness.createAccount(school.id, UserRole.TEACHER);

      await leave(await harness.login(teacher), body).expect(400);

      expect(await isOpen(teacher)).toBe(true);
    });

    it('refuses a wrong one, and keeps the session', async () => {
      const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
      const session = await harness.login(teacher);

      const res = await leave(session, { currentPassword: 'not-this-one' }).expect(401);

      expect(res.body.code).toBe('CURRENT_PASSWORD_INVALID');
      expect(await isOpen(teacher)).toBe(true);
      const trace = await harness.eventually(
        () => traceOf(teacher),
        (actions) => actions.length > 0,
      );
      expect(trace).toEqual(['users.password_refused']);
      await harness.refresh(session.refreshToken).expect(200);
    });

    it('has no way around it', async () => {
      const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
      const { accessToken } = await harness.login(teacher);

      await harness.http
        .delete('/api/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);

      expect(await isOpen(teacher)).toBe(true);
    });
  });

  describe('the last person to run a school', () => {
    it('stays', async () => {
      const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
      const session = await harness.login(director);

      const res = await leave(session).expect(409);

      expect(res.body.code).toBe('LAST_ADMIN');
      expect(await isOpen(director)).toBe(true);
      await harness.refresh(session.refreshToken).expect(200);
    });

    it('is alone among teachers, closed or never confirmed accounts, and other schools', async () => {
      const elsewhere = await harness.createSchool();
      const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
      await harness.createAccount(school.id, UserRole.TEACHER);
      await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN, { deletedAt: new Date() });
      await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN, { emailVerifiedAt: null });
      await harness.createAccount(elsewhere.id, UserRole.SCHOOL_ADMIN);

      await leave(await harness.login(director)).expect(409);

      expect(await isOpen(director)).toBe(true);
    });

    it('may leave once somebody else runs the school', async () => {
      const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
      const successor = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);

      await leave(await harness.login(director)).expect(204);

      expect(await isOpen(director)).toBe(false);
      await leave(await harness.login(successor)).expect(409);
    });

    it('is still there when two directors leave at the same moment', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const { id } = await harness.createSchool();
        const directors = await Promise.all(
          [0, 1].map(() => harness.createAccount(id, UserRole.SCHOOL_ADMIN)),
        );
        const sessions = await Promise.all(directors.map((person) => harness.login(person)));

        const answers = await Promise.all(sessions.map((session) => leave(session)));

        expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
      }
    });
  });

  it('keeps the last person who runs the platform', async () => {
    const others = await harness.prisma.user.findMany({
      where: { role: UserRole.SUPER_ADMIN, deletedAt: null },
      select: { id: true },
    });
    const away = { id: { in: others.map(({ id }) => id) } };
    await harness.prisma.user.updateMany({ where: away, data: { deletedAt: new Date() } });
    try {
      const owner = await harness.createAccount(null, UserRole.SUPER_ADMIN);

      const res = await leave(await harness.login(owner)).expect(409);

      expect(res.body.code).toBe('LAST_SUPER_ADMIN');
      expect(await isOpen(owner)).toBe(true);
    } finally {
      await harness.prisma.user.updateMany({ where: away, data: { deletedAt: null } });
    }
  });
});
