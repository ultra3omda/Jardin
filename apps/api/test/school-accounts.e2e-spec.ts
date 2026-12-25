/**
 * Accounts created by a school: teachers, staff and parents.
 *
 * The school vouches for the address, so the person must be able to sign in at
 * once with the temporary password they were handed, or choose their own
 * through the link of the welcome mail.
 */
import { UserRole, type Tenant, type User } from '@prisma/client';
import { render } from '@react-email/render';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashRefreshToken } from '../src/auth/utils/token.utils';
import { ResendService } from '../src/common/email/resend.service';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

const DAY_MS = 24 * 60 * 60 * 1000;
const NEW_PASSWORD = 'My-Own-Secret-2026';

const KINDS = [
  { path: 'teachers', role: UserRole.TEACHER },
  { path: 'staff', role: UserRole.STAFF },
  { path: 'parents', role: UserRole.PARENT },
] as const;

describe('Accounts created by a school (e2e)', () => {
  let harness: AccountsHarness;
  let school: Tenant;
  let admin: User;
  let adminToken: string;

  beforeAll(async () => {
    harness = await AccountsHarness.start('school-accounts');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    school = await harness.createSchool();
    admin = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    adminToken = (await harness.login(admin)).accessToken;
  });

  function create(path: string, body: Record<string, unknown>, token = adminToken) {
    return harness.http
      .post(`/api/users/${path}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  }

  function person(overrides: Record<string, unknown> = {}) {
    return { email: harness.email('person'), firstName: 'Amel', lastName: 'Khelifi', ...overrides };
  }

  function login(email: string, password: string) {
    return harness.http.post('/api/auth/login').send({ email, password });
  }

  async function welcomeMail(address: string): Promise<{ subject: string; text: string }> {
    const mails = await harness.eventually(
      () => harness.mailsTo(address),
      (found) => found.length > 0,
    );
    expect(mails).toHaveLength(1);
    const mail = mails[0]!;
    return { subject: mail.subject, text: await render(mail.template, { plainText: true }) };
  }

  function oneTimeToken(text: string): string {
    const match = /reset-password\?token=([A-Za-z0-9_-]+)/.exec(text);
    if (!match?.[1]) throw new Error(`No one-time link in: ${text}`);
    return match[1];
  }

  describe('signing in', () => {
    it.each(KINDS)('a new $role signs in with the temporary password', async ({ path, role }) => {
      const body = person();
      const created = await create(path, body).expect(201);

      const session = await login(body.email, created.body.tempPassword).expect(200);

      expect(session.body.user).toMatchObject({ role, email: body.email, tenantId: school.id });
    });

    it.each(KINDS)(
      'a $role created before the address was vouched for signs in too',
      async ({ role }) => {
        const user = await harness.createAccount(school.id, role, { emailVerifiedAt: null });

        await login(user.email, FIXTURE_PASSWORD).expect(200);
      },
    );

    it('a director who registered alone still has to confirm the address', async () => {
      const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN, {
        emailVerifiedAt: null,
      });

      const res = await login(director.email, FIXTURE_PASSWORD).expect(403);

      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    });
  });

  describe('temporary password', () => {
    it('is long, hard to guess, and shown only once', async () => {
      const first = await create('teachers', person({ firstName: 'Sami' })).expect(201);
      const second = await create('teachers', person({ firstName: 'Sami' })).expect(201);

      expect(first.body.tempPassword.length).toBeGreaterThanOrEqual(12);
      expect(first.body.tempPassword).not.toBe(second.body.tempPassword);
      expect(first.body.tempPassword.toLowerCase()).not.toContain('sami');

      const list = await harness.http
        .get('/api/users/teachers')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(JSON.stringify(list.body)).not.toContain(first.body.tempPassword);
      expect(JSON.stringify(list.body)).not.toContain('passwordHash');
    });
  });

  it('reads Klasso in the language of the school, opened alone or with a list', async () => {
    const arabic = await harness.createSchool({ locale: 'ar' });
    const director = await harness.createAccount(arabic.id, UserRole.SCHOOL_ADMIN);
    const { accessToken } = await harness.login(director);
    const [alone, listed] = [person(), person()];

    const opened = await create('teachers', alone, accessToken).expect(201);
    const line = [listed.firstName, listed.lastName, listed.email].join(',');
    const list = await harness.http
      .post('/api/imports/teachers?dryRun=false')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', Buffer.from(`Prénom,Nom,Email\n${line}`), 'teachers.csv')
      .expect(201);

    expect(list.body.accounts).toHaveLength(1);
    for (const { email, tempPassword } of [opened.body, ...list.body.accounts]) {
      const session = await login(email, tempPassword).expect(200);
      expect(session.body.user).toMatchObject({ locale: 'ar' });
    }
  });

  describe('address already taken', () => {
    it('stores the address in lower case and recognises it whatever the case', async () => {
      const email = harness.email('Mixed.Case');
      const created = await create('teachers', person({ email })).expect(201);
      expect(created.body.email).toBe(email.toLowerCase());

      const res = await create('parents', person({ email: email.toUpperCase() })).expect(409);

      expect(res.body).toMatchObject({ code: 'EMAIL_ALREADY_USED', role: 'TEACHER' });
      expect(res.body.message).toMatch(/enseignant/i);
    });

    it('lets two schools use the same address', async () => {
      const body = person();
      await create('parents', body).expect(201);
      const other = await harness.createSchool();
      const otherAdmin = await harness.createAccount(other.id, UserRole.SCHOOL_ADMIN);
      const { accessToken } = await harness.login(otherAdmin);

      await create('parents', body, accessToken).expect(201);
    });

    it('answers 409 to every request but one when several arrive together', async () => {
      const body = person();

      const results = await Promise.all(
        Array.from({ length: 4 }, () => create('parents', body).then((res) => res)),
      );

      const statuses = results.map((res) => res.status).sort();
      expect(statuses).toEqual([201, 409, 409, 409]);
      const refused = results.filter((res) => res.status === 409);
      expect(refused.map((res) => res.body.code)).toEqual(Array(3).fill('EMAIL_ALREADY_USED'));
    });

    it('points to the deactivated account that holds the address, which can be restored', async () => {
      const body = person();
      const created = await create('teachers', body).expect(201);
      await harness.http
        .delete(`/api/users/teachers/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      const res = await create('teachers', body).expect(409);
      expect(res.body).toMatchObject({
        code: 'ACCOUNT_DEACTIVATED',
        accountId: created.body.id,
        role: UserRole.TEACHER,
      });

      await harness.http
        .patch(`/api/users/teachers/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: true })
        .expect(200);
      await login(body.email, created.body.tempPassword).expect(200);
    });

    it('never tells a school that another school uses the address', async () => {
      const other = await harness.createSchool();
      const stranger = await harness.createAccount(other.id, UserRole.PARENT, {
        deletedAt: new Date(),
      });

      const res = await create('parents', person({ email: stranger.email })).expect(201);

      expect(res.body.id).not.toBe(stranger.id);
    });
  });

  it('does not take the text "false" for a yes', async () => {
    const teacher = await harness.createAccount(school.id, UserRole.TEACHER, {
      deletedAt: new Date(),
    });

    await harness.http
      .patch(`/api/users/teachers/${teacher.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: 'false' })
      .expect(400);

    const row = await harness.prisma.user.findUniqueOrThrow({ where: { id: teacher.id } });
    expect(row.deletedAt).not.toBeNull();
  });

  describe('welcome mail', () => {
    it('names the school and gives the login address, without the password', async () => {
      const body = person({ firstName: 'Leïla' });
      const created = await create('parents', body).expect(201);

      const { subject, text } = await welcomeMail(body.email);

      expect(subject).toContain(school.name);
      expect(text).toContain('Leïla');
      expect(text).toContain(`/t/${school.slug}/login`);
      expect(text).not.toContain(created.body.tempPassword);
    });

    it('carries a one-time link, valid seven days, to choose a password', async () => {
      const body = person();
      const created = await create('teachers', body).expect(201);
      const token = oneTimeToken((await welcomeMail(body.email)).text);

      const stored = await harness.prisma.passwordResetToken.findUniqueOrThrow({
        where: { tokenHash: hashRefreshToken(token) },
      });
      const lifeInDays = (stored.expiresAt.getTime() - stored.createdAt.getTime()) / DAY_MS;
      expect(stored.userId).toBe(created.body.id);
      expect(Math.round(lifeInDays)).toBe(7);

      await harness.http
        .post('/api/auth/password/reset')
        .send({ token, newPassword: NEW_PASSWORD })
        .expect(200);
      await login(body.email, NEW_PASSWORD).expect(200);
      await login(body.email, created.body.tempPassword).expect(401);
      await harness.http
        .post('/api/auth/password/reset')
        .send({ token, newPassword: `${NEW_PASSWORD}-again` })
        .expect(400);
    });

    it('is not sent when the account could not be created', async () => {
      const taken = await harness.createAccount(school.id, UserRole.PARENT);

      await create('parents', person({ email: taken.email })).expect(409);

      expect(harness.mailsTo(taken.email)).toHaveLength(0);
    });

    it('never makes the creation fail', async () => {
      const resend = harness.moduleRef.get(ResendService);
      const send = vi.spyOn(resend, 'send').mockRejectedValue(new Error('provider down'));
      try {
        const body = person();
        const created = await create('staff', body).expect(201);
        await harness.eventually(
          () => send.mock.calls.length,
          (calls) => calls > 0,
        );

        await login(body.email, created.body.tempPassword).expect(200);
      } finally {
        send.mockRestore();
      }
    });
  });

  describe('proof of address', () => {
    it('choosing a password through a mailed link confirms the address', async () => {
      const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN, {
        emailVerifiedAt: null,
      });
      await harness.http
        .post('/api/auth/password/forgot')
        .send({ email: director.email })
        .expect(204);
      const mails = await harness.eventually(
        () => harness.mailsTo(director.email),
        (found) => found.length > 0,
      );
      const token = oneTimeToken(await render(mails[0]!.template, { plainText: true }));

      await harness.http
        .post('/api/auth/password/reset')
        .send({ token, newPassword: NEW_PASSWORD })
        .expect(200);

      await login(director.email, NEW_PASSWORD).expect(200);
    });
  });
});
