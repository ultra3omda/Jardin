/**
 * Removing somebody from a school must take their access away: no session
 * survives, whichever button closed the account, and the phone they carry stops
 * receiving news about the children.
 */
import { UserRole, type Tenant, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

const PUSH_TOKEN = 'ExponentPushToken[account-removal]';
/** Enough rounds for a race between two requests to show up. */
const RACE_ROUNDS = 8;

const KINDS = [
  { path: 'teachers', role: UserRole.TEACHER },
  { path: 'staff', role: UserRole.STAFF },
  { path: 'parents', role: UserRole.PARENT },
] as const;

const WAYS = ['DELETE', 'PATCH isActive:false'] as const;

const EVERY_WAY = KINDS.flatMap((kind) => WAYS.map((way) => ({ ...kind, way })));

describe('Removing an account (e2e)', () => {
  let harness: AccountsHarness;
  let school: Tenant;
  let adminId: string;
  let adminToken: string;

  beforeAll(async () => {
    harness = await AccountsHarness.start('account-removal');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    school = await harness.createSchool();
    const admin = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    adminId = admin.id;
    adminToken = (await harness.login(admin)).accessToken;
  });

  function close(path: string, id: string, way: (typeof WAYS)[number], token = adminToken) {
    const url = `/api/users/${path}/${id}`;
    const authorization = `Bearer ${token}`;
    return way === 'DELETE'
      ? harness.http.delete(url).set('Authorization', authorization)
      : harness.http.patch(url).set('Authorization', authorization).send({ isActive: false });
  }

  function reopen(path: string, id: string) {
    return harness.http
      .patch(`/api/users/${path}/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true });
  }

  function liveSessions(user: User): Promise<number> {
    return harness.prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } });
  }

  it.each(EVERY_WAY)('$way /users/$path ends every session', async ({ path, role, way }) => {
    const person = await harness.createAccount(school.id, role, { expoPushToken: PUSH_TOKEN });
    const phone = await harness.login(person);
    const laptop = await harness.login(person);

    const res = await close(path, person.id, way);
    expect([200, 204]).toContain(res.status);

    await harness.refresh(phone.refreshToken).expect(401);
    await harness.refresh(laptop.refreshToken).expect(401);
    expect(await liveSessions(person)).toBe(0);
    await harness.http
      .post('/api/auth/login')
      .send({ email: person.email, password: FIXTURE_PASSWORD })
      .expect(401);
    const row = await harness.prisma.user.findUniqueOrThrow({ where: { id: person.id } });
    expect(row.deletedAt).not.toBeNull();
    expect(row.expoPushToken).toBeNull();
  });

  it('leaves everybody else signed in', async () => {
    const leaver = await harness.createAccount(school.id, UserRole.TEACHER);
    const colleague = await harness.createAccount(school.id, UserRole.TEACHER);
    const session = await harness.login(colleague);

    await close('teachers', leaver.id, 'DELETE').expect(204);

    await harness.refresh(session.refreshToken).expect(200);
  });

  it('refuses a token rotated just before the removal, grace window or not', async () => {
    const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
    const session = await harness.login(teacher);
    await harness.refresh(session.refreshToken).expect(200);

    await close('teachers', teacher.id, 'DELETE').expect(204);

    await harness.refresh(session.refreshToken).expect(401);
    expect(await liveSessions(teacher)).toBe(0);
  });

  it('is not outrun by a refresh happening at the same moment', async () => {
    for (let round = 0; round < RACE_ROUNDS; round += 1) {
      const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
      const session = await harness.login(teacher);

      await Promise.all([
        harness.refresh(session.refreshToken).then((res) => res),
        close('teachers', teacher.id, 'DELETE').then((res) => res),
        harness.refresh(session.refreshToken).then((res) => res),
      ]);

      expect(await liveSessions(teacher)).toBe(0);
    }
  });

  it('cuts off people removed before sessions were closed with the account', async () => {
    const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
    const session = await harness.login(teacher);
    await harness.login(teacher);
    // What production holds today: deletedAt set, refresh tokens still live.
    await harness.prisma.user.update({
      where: { id: teacher.id },
      data: { deletedAt: new Date() },
    });

    await harness.refresh(session.refreshToken).expect(401);

    expect(await liveSessions(teacher)).toBe(0);
  });

  it('refuses the people of a school that no longer exists', async () => {
    const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
    const session = await harness.login(teacher);
    await harness.prisma.tenant.update({
      where: { id: school.id },
      data: { deletedAt: new Date() },
    });

    await harness.refresh(session.refreshToken).expect(401);
    await harness.http
      .post('/api/auth/login')
      .send({ email: teacher.email, password: FIXTURE_PASSWORD })
      .expect(401);
  });

  describe('reopening an account', () => {
    it.each(KINDS)('lets the $role sign in again, with a new session only', async (kind) => {
      const person = await harness.createAccount(school.id, kind.role);
      const before = await harness.login(person);
      await close(kind.path, person.id, 'DELETE').expect(204);

      await reopen(kind.path, person.id).expect(200);

      await harness.refresh(before.refreshToken).expect(401);
      await harness.login(person);
    });

    it('is possible from the list of closed accounts', async () => {
      const parent = await harness.createAccount(school.id, UserRole.PARENT);
      await close('parents', parent.id, 'DELETE').expect(204);

      const list = (query: string) =>
        harness.http
          .get(`/api/users/parents${query}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200)
          .then((res) => res.body.items as Array<{ id: string; deletedAt: string | null }>);

      expect(await list('')).toEqual([]);
      const all = await list('?includeInactive=true');
      expect(all).toHaveLength(1);
      expect(all[0]).toMatchObject({ id: parent.id, deletedAt: expect.any(String) });
    });
  });

  describe('who may do it', () => {
    it('ignores the accounts of another school', async () => {
      const other = await harness.createSchool();
      const stranger = await harness.createAccount(other.id, UserRole.TEACHER);
      const session = await harness.login(stranger);

      await close('teachers', stranger.id, 'DELETE').expect(404);
      await close('teachers', stranger.id, 'PATCH isActive:false').expect(404);

      await harness.refresh(session.refreshToken).expect(200);
    });

    it('does not close a director or a parent through the route of the teachers', async () => {
      const parent = await harness.createAccount(school.id, UserRole.PARENT);
      const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);

      await close('teachers', parent.id, 'DELETE').expect(404);
      await close('teachers', director.id, 'DELETE').expect(404);
    });

    it('is reserved to the administrators of the school', async () => {
      const parent = await harness.createAccount(school.id, UserRole.PARENT);
      const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
      const { accessToken } = await harness.login(teacher);

      await close('parents', parent.id, 'DELETE', accessToken).expect(403);
      await close('parents', parent.id, 'PATCH isActive:false', accessToken).expect(403);
    });
  });

  it('records who closed and who reopened an account, once per change', async () => {
    const teacher = await harness.createAccount(school.id, UserRole.TEACHER);
    await close('teachers', teacher.id, 'DELETE').expect(204);
    await close('teachers', teacher.id, 'PATCH isActive:false').expect(200);
    await reopen('teachers', teacher.id).expect(200);
    await reopen('teachers', teacher.id).expect(200);

    const entries = await harness.prisma.auditLog.findMany({
      where: { tenantId: school.id, action: { startsWith: 'users.account_' } },
      orderBy: { createdAt: 'asc' },
    });

    const metadata = { accountId: teacher.id, role: UserRole.TEACHER };
    expect(entries).toEqual([
      expect.objectContaining({ action: 'users.account_closed', userId: adminId, metadata }),
      expect.objectContaining({ action: 'users.account_reopened', userId: adminId, metadata }),
    ]);
  });

  it('edits a parent without touching their access', async () => {
    const parent = await harness.createAccount(school.id, UserRole.PARENT);
    const session = await harness.login(parent);

    const res = await harness.http
      .patch(`/api/users/parents/${parent.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ firstName: ' Nadia ', phone: '+216 22 345 678' })
      .expect(200);

    expect(res.body).toMatchObject({ firstName: 'Nadia', phone: '+216 22 345 678' });
    expect(res.body).not.toHaveProperty('passwordHash');
    await harness.refresh(session.refreshToken).expect(200);
  });

  it.each([UserRole.TEACHER, UserRole.STAFF])(
    'corrects the phone of a %s, refuses one that is not a number, and takes it out',
    async (role) => {
      const { id } = await harness.createAccount(school.id, role);
      const people = role === UserRole.TEACHER ? 'teachers' : 'staff';
      const correct = (phone: string | null) =>
        harness.http
          .patch(`/api/users/${people}/${id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ phone });

      expect((await correct('+216 22 345 678').expect(200)).body.phone).toBe('+216 22 345 678');
      await correct('call me').expect(400);
      expect((await correct(null).expect(200)).body.phone).toBeNull();
    },
  );
});
