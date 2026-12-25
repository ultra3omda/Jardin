/**
 * The visitors of a demo school all share its accounts. None of them may learn
 * where the others come from, nor sign them out.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createId } from '@paralleldrive/cuid2';
import { UserRole, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

const MINE = { ip: '198.51.100.60', browser: 'Firefox of the visitor' };
const THEIRS = { ip: '203.0.113.61', browser: 'Safari of somebody else' };

type Device = typeof MINE;

interface Listed {
  id: string;
  ip: string;
  userAgent: string;
}

describe('Sessions of a shared account (e2e)', () => {
  let harness: AccountsHarness;
  let demoAccount: User;
  let realAccount: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('visitors');
    (harness.app as NestExpressApplication).set('trust proxy', true);
  });

  afterAll(() => harness.stop());

  beforeEach(async () => {
    const real = await harness.createSchool();
    const demo = await harness.createSchool({ slug: `demo-${real.slug}` });
    demoAccount = await harness.createAccount(demo.id, UserRole.SCHOOL_ADMIN);
    realAccount = await harness.createAccount(real.id, UserRole.SCHOOL_ADMIN);
  });

  async function signIn({ email }: User, { ip, browser }: Device): Promise<string> {
    const res = await harness.http
      .post('/api/auth/login')
      .set({ 'X-Forwarded-For': ip, 'User-Agent': browser })
      .send({ email, password: FIXTURE_PASSWORD })
      .expect(200);
    return res.body.accessToken;
  }

  function call(method: 'get' | 'post' | 'delete', path: string, token: string, by: Device) {
    return harness.http[method](`/api/users/me/${path}`)
      .auth(token, { type: 'bearer' })
      .set({ 'X-Forwarded-For': by.ip, 'User-Agent': by.browser });
  }

  async function sessionsOf(token: string, by: Device): Promise<Listed[]> {
    const { body } = await call('get', 'sessions', token, by).expect(200);
    return body;
  }

  async function journalOf(token: string): Promise<{ action: string; ip: string | null }[]> {
    const { body } = await harness.http
      .get('/api/audit')
      .auth(token, { type: 'bearer' })
      .expect(200);
    return body.items;
  }

  it('shows a visitor of the demo their own ones only', async () => {
    const mine = await signIn(demoAccount, MINE);
    await signIn(demoAccount, THEIRS);

    const listed = await sessionsOf(mine, MINE);

    expect(listed.map(({ ip, userAgent }) => [ip, userAgent])).toEqual([[MINE.ip, MINE.browser]]);
  });

  it('shows them the one opened with one click as well', async () => {
    const { body } = await harness.http
      .post('/api/auth/demo-login')
      .set({ 'X-Forwarded-For': MINE.ip, 'User-Agent': MINE.browser })
      .send({ persona: 'admin-primary' })
      .expect(200);

    const listed = await sessionsOf(body.accessToken, MINE);

    expect(listed[0]).toMatchObject({ ip: MINE.ip, userAgent: MINE.browser });
  });

  it('keeps a visitor of the demo from signing out another', async () => {
    const mine = await signIn(demoAccount, MINE);
    const [theirs] = await sessionsOf(await signIn(demoAccount, THEIRS), THEIRS);

    await call('delete', `sessions/${theirs!.id}`, mine, MINE).expect(404);

    const [ours] = await sessionsOf(mine, MINE);
    await call('delete', `sessions/${ours!.id}`, mine, MINE).expect(204);
  });

  it('gives a visitor of the demo no archive of what the others did', async () => {
    const mine = await signIn(demoAccount, MINE);

    const res = await call('post', 'export', mine, MINE).expect(403);

    expect(res.body.code).toBe('DEMO_ACCOUNT_SHARED');
  });

  it('lets nobody take an account of the demo away by changing its address', async () => {
    const openWith = async (persona: string) => {
      const { body } = await harness.http
        .post('/api/auth/demo-login')
        .send({ persona })
        .expect(200);
      return body as { accessToken: string; user: { id: string; email: string } };
    };
    const { accessToken } = await openWith('admin-primary');
    const teacher = (await openWith('teacher-primary')).user;
    const correct = (id: string, changes: object) =>
      harness.http
        .patch(`/api/users/teachers/${id}`)
        .auth(accessToken, { type: 'bearer' })
        .send(changes);

    const refused = await correct(teacher.id, { email: harness.email('visitor') }).expect(403);

    expect(refused.body.code).toBe('DEMO_ADDRESS_SHARED');
    await correct(teacher.id, { email: teacher.email.toUpperCase() }).expect(200);
    const added = await harness.http
      .post('/api/users/teachers')
      .auth(accessToken, { type: 'bearer' })
      .send({ email: harness.email('added'), firstName: 'Amel', lastName: 'Trabelsi' })
      .expect(201);
    await correct(added.body.id, { email: harness.email('corrected') }).expect(200);
  });

  it('says in the journal of the school neither who visits it nor from where', async () => {
    const mine = await signIn(demoAccount, MINE);
    await signIn(demoAccount, THEIRS);
    await harness.prisma.auditLog.create({
      data: {
        id: createId(),
        tenantId: demoAccount.tenantId,
        userId: demoAccount.id,
        action: 'demo.login',
        resource: 'persona:admin-primary',
        ip: THEIRS.ip,
      },
    });

    const shown = await journalOf(mine);

    expect(shown.map(({ action, ip }) => [action, ip])).toEqual([
      ['auth.login.success', null],
      ['auth.login.success', null],
    ]);
    const [entry] = await journalOf(await signIn(realAccount, MINE));
    expect(entry!.ip).toBe(MINE.ip);
  });

  it('shows the owner of a real account every device, and lets them close it', async () => {
    const laptop = await signIn(realAccount, MINE);
    await signIn(realAccount, THEIRS);
    const listed = await sessionsOf(laptop, MINE);
    expect(listed.map(({ ip }) => ip).sort()).toEqual([MINE.ip, THEIRS.ip].sort());

    const phone = listed.find(({ ip }) => ip === THEIRS.ip)!;
    await call('delete', `sessions/${phone.id}`, laptop, MINE).expect(204);

    expect(await sessionsOf(laptop, MINE)).toHaveLength(1);
    const trace = await harness.prisma.auditLog.findFirstOrThrow({
      where: { userId: realAccount.id, action: 'users.session_revoked' },
    });
    expect(trace.tenantId).toBe(realAccount.tenantId);
  });
});
