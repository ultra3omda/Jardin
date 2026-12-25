/**
 * The public one-click demo is shared by every visitor: whatever one of them
 * did to a persona, the next one must find it working.
 */
import { UserRole, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { DemoPersona } from '../src/demo-login/dto/demo-login.dto';
import { AccountsHarness, type TestSession } from './support/accounts-harness';

const SLUG = 'demo-ecole';

interface DemoSession extends TestSession {
  user: Pick<User, 'id' | 'role'>;
  tenant: unknown;
}

describe('One-click demo (e2e)', () => {
  let harness: AccountsHarness;
  let wasSeeded: boolean;

  beforeAll(async () => {
    harness = await AccountsHarness.start('demo-login');
    wasSeeded = (await harness.prisma.tenant.count({ where: { slug: SLUG } })) > 0;
  });

  afterAll(async () => {
    if (!wasSeeded) {
      await harness.prisma.auditLog.deleteMany({ where: { tenant: { slug: SLUG } } });
      await harness.prisma.tenant.deleteMany({ where: { slug: SLUG } });
    }
    await harness.stop();
  });

  async function enter(persona: DemoPersona): Promise<DemoSession> {
    const res = await harness.http.post('/api/auth/demo-login').send({ persona }).expect(200);
    return res.body;
  }

  /** What a visitor needs: a session that lasts, on an account that exists. */
  async function expectWorking(session: DemoSession): Promise<void> {
    const renewed = await harness.refresh(session.refreshToken).expect(200);
    await harness.http
      .get('/api/users/me')
      .set('Authorization', `Bearer ${renewed.body.accessToken}`)
      .expect(200);
  }

  it('opens a persona on a database that has never seen it', async () => {
    await expectWorking(await enter('staff'));
  });

  // The site and the phone keep what the sign-in says until they are opened again.
  it('says all that the profile says of the persona and of the school', async () => {
    const { accessToken, user, tenant } = await enter('admin-primary');

    const profile = await harness.http
      .get('/api/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect({ user, tenant }).toEqual(profile.body);
  });

  it('restores a persona after a visitor deleted the account', async () => {
    const visitor = await enter('parent-primary');
    await harness.prisma.user.update({
      where: { id: visitor.user.id },
      data: { deletedAt: new Date() },
    });

    const next = await enter('parent-primary');

    expect(next.user).toMatchObject({ id: visitor.user.id, role: UserRole.PARENT });
    await expectWorking(next);
  });

  it('restores the teacher after the demo director closed the account', async () => {
    const director = await enter('admin-primary');
    const teacher = await enter('teacher-primary');
    await harness.http
      .delete(`/api/users/teachers/${teacher.user.id}`)
      .set('Authorization', `Bearer ${director.accessToken}`)
      .expect(204);
    await harness.refresh(teacher.refreshToken).expect(401);

    await expectWorking(await enter('teacher-primary'));

    const list = await harness.http
      .get('/api/users/teachers')
      .set('Authorization', `Bearer ${director.accessToken}`)
      .expect(200);
    expect(list.body.items.map((row: User) => row.id)).toContain(teacher.user.id);
  });

  describe('repairs what a visitor cannot break but an operator can', () => {
    let persona: DemoSession;

    beforeEach(async () => {
      persona = await enter('admin-primary');
    });

    it('a removed demo school', async () => {
      await harness.prisma.tenant.update({
        where: { slug: SLUG },
        data: { deletedAt: new Date() },
      });

      await expectWorking(await enter('admin-primary'));
    });

    it('an account whose address was never verified', async () => {
      await harness.prisma.user.update({
        where: { id: persona.user.id },
        data: { emailVerifiedAt: null },
      });

      await enter('admin-primary');

      const row = await harness.prisma.user.findUniqueOrThrow({ where: { id: persona.user.id } });
      expect(row.emailVerifiedAt).not.toBeNull();
    });
  });
});
