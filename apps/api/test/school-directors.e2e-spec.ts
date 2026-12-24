/**
 * Who directs a school, seen from the platform: its invitation can be sent again, to a
 * corrected address, and somebody else can be appointed once it has a director.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { TenantType, UserRole, type Tenant, type User } from '@prisma/client';
import type request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { InviteTokensService } from '../src/admin/invite-tokens.service';
import { AccountSessionsService } from '../src/auth/core/account-sessions.service';
import { ResendService } from '../src/common/email/resend.service';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

interface Prepared {
  id: string;
  directorEmail: string;
  token: string;
}

const HOUR_MS = 3_600_000;

describe('The direction of a school, seen from the platform (e2e)', () => {
  let api: AccountsHarness;
  let platform: User;
  let platformToken: string;
  let sequence = 0;

  beforeAll(async () => {
    api = await AccountsHarness.start('directors');
    platform = await api.createAccount(null, UserRole.SUPER_ADMIN);
    platformToken = (await api.login(platform)).accessToken;
  });

  afterAll(() => api.stop());

  const send = (path: string, body: object = {}): request.Test =>
    api.http.post(`/api/admin/tenants/${path}`).auth(platformToken, { type: 'bearer' }).send(body);

  const tokenOf = (url: string): string => new URL(url).searchParams.get('token')!;

  /** A school as the platform prepares one, whose director has not answered yet. */
  async function prepare(): Promise<Prepared> {
    sequence += 1;
    const directorEmail = api.email('directrice');
    const { body } = await api.http
      .post('/api/admin/tenants')
      .auth(platformToken, { type: 'bearer' })
      .send({
        name: `École préparée ${sequence}`,
        slug: `${api.scope}-prepared-${sequence}`,
        type: TenantType.PRIMARY_SCHOOL,
        adminEmail: directorEmail,
        adminFirstName: 'Lina',
        adminLastName: 'Ben Ali',
      })
      .expect(201);
    return { id: body.tenant.id, directorEmail, token: tokenOf(body.invite.url) };
  }

  async function register(token: string, email: string, status = 201): Promise<request.Response> {
    return api.http
      .post('/api/auth/register')
      .send({
        inviteToken: token,
        admin: { email, firstName: 'Lina', lastName: 'Ben Ali', password: FIXTURE_PASSWORD },
      })
      .expect(status);
  }

  async function opens(token: string): Promise<boolean> {
    const { status } = await api.http.post('/api/auth/invites/lookup').send({ token });
    return status === 200;
  }

  async function summaryOf(id: string): Promise<Record<string, unknown>> {
    const { body } = await api.http
      .get(`/api/admin/tenants/${id}`)
      .auth(platformToken, { type: 'bearer' })
      .expect(200);
    return body;
  }

  const usersOf = (tenantId: string): Promise<User[]> =>
    api.prisma.user.findMany({ where: { tenantId }, orderBy: { createdAt: 'asc' } });

  describe('sending the invitation again', () => {
    let school: Prepared;

    beforeEach(async () => {
      school = await prepare();
    });

    it('gives another link, and ends the previous one', async () => {
      const { body } = await send(`${school.id}/resend-invite`).expect(201);

      expect(body).toEqual({
        id: expect.any(String),
        url: expect.stringContaining('/register?token='),
        expiresAt: expect.any(String),
        invitedEmail: school.directorEmail,
        emailSent: true,
      });
      expect(await opens(school.token)).toBe(false);
      const joined = await register(tokenOf(body.url), school.directorEmail);
      expect(joined.body.tenant.id).toBe(school.id);
    });

    it('goes to another address when the first one was wrong', async () => {
      const wrong = school.directorEmail;
      const right = api.email('la-bonne-adresse');
      await api.http.post('/api/auth/password/forgot').send({ email: wrong }).expect(204);
      const stranger = await api.tokenMailedTo(wrong);

      const { body } = await send(`${school.id}/resend-invite`, {
        email: right.toUpperCase(),
      });

      expect(body).toMatchObject({ invitedEmail: right, emailSent: true });
      expect(api.mailsTo(right)).toHaveLength(1);
      await register(tokenOf(body.url), right);
      const users = await usersOf(school.id);
      expect(users.map(({ email }) => email)).toEqual([right]);
      // Whoever reads the wrong mailbox can no longer choose a password for that account.
      await api.http
        .post('/api/auth/password/reset')
        .send({ token: stranger, newPassword: FIXTURE_PASSWORD })
        .expect(400);
      const trace = await api.prisma.auditLog.findFirst({
        where: {
          action: 'admin.tenant.director_email_corrected',
          metadata: { path: ['tenantId'], equals: school.id },
        },
      });
      expect(trace).toMatchObject({ userId: platform.id, tenantId: null });
    });

    it('says so when the mail did not leave, and still gives the link', async () => {
      vi.spyOn(api.moduleRef.get(ResendService), 'send').mockResolvedValueOnce({ success: false });

      const { body } = await send(`${school.id}/resend-invite`).expect(201);

      expect(body.emailSent).toBe(false);
      expect(await opens(tokenOf(body.url))).toBe(true);
    });

    it('ends a link sent before invitations named their school', async () => {
      const older = await api.moduleRef
        .get(InviteTokensService)
        .create(platform.id, { invitedEmail: school.directorEmail });

      await send(`${school.id}/resend-invite`).expect(201);

      expect(await opens(older.token)).toBe(false);
    });

    it('refuses an address that has an account in the school, and changes nothing', async () => {
      const teacher = await api.createAccount(school.id, UserRole.TEACHER);

      const { body } = await send(`${school.id}/resend-invite`, { email: teacher.email }).expect(
        409,
      );

      expect(body.code).toBe('INVITED_ADDRESS_HAS_ACCOUNT');
      expect(await opens(school.token)).toBe(true);
      const [director] = await usersOf(school.id);
      expect(director!.email).toBe(school.directorEmail);
    });

    it('refuses once somebody directs the school', async () => {
      await register(school.token, school.directorEmail);

      const { body } = await send(`${school.id}/resend-invite`).expect(400);

      expect(body.code).toBe('TENANT_ALREADY_ONBOARDED');
    });

    it('refuses while the director works in the session of their registration', async () => {
      // An open link vouches for no address: this one still has to be confirmed.
      const { token } = await api.moduleRef.get(InviteTokensService).create(platform.id, {});
      sequence += 1;
      const slug = `${api.scope}-open-${sequence}`;
      const person = { firstName: 'Lina', lastName: 'Ben Ali', password: FIXTURE_PASSWORD };
      const { body } = await api.http
        .post('/api/auth/register')
        .send({
          inviteToken: token,
          tenant: { name: 'École ouverte', slug, type: TenantType.PRIMARY_SCHOOL },
          admin: { ...person, email: api.email('directrice') },
        })
        .expect(201);

      const refusal = await send(`${body.tenant.id}/resend-invite`, { email: api.email('autre') });

      expect(refusal).toMatchObject({ status: 400, body: { code: 'TENANT_ALREADY_ONBOARDED' } });
      expect(await summaryOf(body.tenant.id)).toMatchObject({ adminOnboarded: true });
    });

    it('leaves nobody else in the account it gives', async () => {
      const [waiting] = await usersOf(school.id);
      const sessions = api.moduleRef.get(AccountSessionsService);
      const { refreshToken } = await sessions.open(api.prisma, waiting!, {});

      await register(school.token, school.directorEmail);

      await api.refresh(refreshToken).expect(401);
    });

    it('does not take the closed account of a former director for the one to invite', async () => {
      await api.createAccount(school.id, UserRole.SCHOOL_ADMIN, {
        deletedAt: new Date(),
        createdAt: new Date(Date.now() - HOUR_MS),
      });

      const { body } = await send(`${school.id}/resend-invite`).expect(201);

      expect(body.invitedEmail).toBe(school.directorEmail);
    });

    it.each([{ email: 'pas une adresse' }, { email: '' }, { role: 'TEACHER' }])(
      'refuses what is not an address: %o',
      async (body) => {
        await send(`${school.id}/resend-invite`, body).expect(400);
      },
    );
  });

  describe('sending the invitation of a school nobody has an account in', () => {
    let school: Tenant;

    beforeEach(async () => {
      school = await api.createSchool();
    });

    it('writes to the address that was invited last', async () => {
      const invites = api.moduleRef.get(InviteTokensService);
      const email = api.email('signee');
      const options = { tenantId: school.id };
      await invites.create(platform.id, { invitedEmail: api.email('avant') }, {}, options);
      const { id } = await invites.create(platform.id, { invitedEmail: email }, {}, options);
      await api.prisma.inviteToken.update({ where: { id }, data: { expiresAt: new Date(0) } });

      const { body } = await send(`${school.id}/resend-invite`).expect(201);

      expect(body.invitedEmail).toBe(email);
      const joined = await register(tokenOf(body.url), email);
      expect(joined.body.tenant.id).toBe(school.id);
    });

    it('does not write to somebody whose account in the school was closed', async () => {
      const former = await api.createAccount(school.id, UserRole.SCHOOL_ADMIN, {
        deletedAt: new Date(),
      });
      const { id } = await api.moduleRef
        .get(InviteTokensService)
        .create(platform.id, { invitedEmail: former.email }, {}, { tenantId: school.id });
      await api.prisma.inviteToken.update({ where: { id }, data: { consumedAt: new Date() } });

      const { body } = await send(`${school.id}/resend-invite`).expect(409);

      expect(body.code).toBe('INVITED_ADDRESS_HAS_ACCOUNT');
      await send(`${school.id}/resend-invite`, { email: api.email('nouvelle') }).expect(201);
    });

    it('asks for an address when none is known', async () => {
      const { body } = await send(`${school.id}/resend-invite`).expect(400);
      expect(body.code).toBe('TENANT_HAS_NO_ADMIN');

      await send(`${school.id}/resend-invite`, { email: api.email('nouvelle') }).expect(201);
    });
  });

  describe('appointing another director', () => {
    let school: Prepared;

    beforeEach(async () => {
      school = await prepare();
      await register(school.token, school.directorEmail);
    });

    it('invites them to the same school, and leaves the first one alone', async () => {
      const email = api.email('seconde');

      const { body } = await send(`${school.id}/director-invitations`, { email }).expect(201);

      expect(body).toMatchObject({ invitedEmail: email, emailSent: true });
      expect(await usersOf(school.id)).toHaveLength(1);
      const joined = await register(tokenOf(body.url), email);
      expect(joined.body).toMatchObject({
        user: { role: 'SCHOOL_ADMIN' },
        tenant: { id: school.id },
      });
      await api.login({ email: school.directorEmail });
    });

    it('ends the previous link when the same person is invited twice', async () => {
      const email = api.email('seconde');
      const other = api.email('troisieme');
      const first = await send(`${school.id}/director-invitations`, { email });
      const third = await send(`${school.id}/director-invitations`, { email: other });

      await send(`${school.id}/director-invitations`, { email }).expect(201);

      expect(await opens(tokenOf(first.body.url))).toBe(false);
      expect(await opens(tokenOf(third.body.url))).toBe(true);
    });

    it.each([
      ['works', {}],
      ['was closed', { deletedAt: new Date() }],
    ])('refuses an address whose account in the school %s', async (_, state) => {
      const { email } = await api.createAccount(school.id, UserRole.STAFF, state);

      const { body } = await send(`${school.id}/director-invitations`, { email }).expect(409);

      expect(body.code).toBe('INVITED_ADDRESS_HAS_ACCOUNT');
    });

    it('needs an address, and a school that exists', async () => {
      await send(`${school.id}/director-invitations`).expect(400);
      const { body } = await send('unknown/director-invitations', {
        email: api.email('seconde'),
      }).expect(404);
      expect(body.code).toBe('TENANT_NOT_FOUND');
    });
  });

  describe('telling where the invitation stands', () => {
    it('follows it until the director has joined', async () => {
      const school = await prepare();
      expect(await summaryOf(school.id)).toMatchObject({
        adminOnboarded: false,
        inviteStatus: 'pending',
        invitedEmail: school.directorEmail,
      });

      await api.prisma.inviteToken.updateMany({
        where: { tenantId: school.id },
        data: { expiresAt: new Date(0) },
      });
      expect(await summaryOf(school.id)).toMatchObject({ inviteStatus: 'expired' });

      const { body } = await send(`${school.id}/resend-invite`);
      await register(tokenOf(body.url), school.directorEmail);
      expect(await summaryOf(school.id)).toMatchObject({
        adminOnboarded: true,
        inviteStatus: 'consumed',
        usersCount: 1,
      });
    });

    it('does not mix two schools up whose director is the same person', async () => {
      const [one, other] = [await prepare(), await prepare()];
      await api.prisma.user.updateMany({
        where: { tenantId: other.id },
        data: { email: one.directorEmail },
      });
      await api.prisma.inviteToken.updateMany({
        where: { tenantId: other.id },
        data: { invitedEmail: one.directorEmail, expiresAt: new Date(0) },
      });

      expect(await summaryOf(one.id)).toMatchObject({ inviteStatus: 'pending' });
      expect(await summaryOf(other.id)).toMatchObject({ inviteStatus: 'expired' });
    });

    it('does not believe a school joined because its director created another one', async () => {
      const school = await prepare();
      await api.prisma.inviteToken.updateMany({
        where: { tenantId: school.id },
        data: { tenantId: null, consumedAt: new Date() },
      });

      expect(await summaryOf(school.id)).toMatchObject({
        adminOnboarded: false,
        inviteStatus: 'expired',
      });
    });

    it('says the same in the list', async () => {
      const school = await prepare();

      const { body } = await api.http
        .get('/api/admin/tenants')
        .auth(platformToken, { type: 'bearer' })
        .expect(200);

      const row = (body as { id: string }[]).find(({ id }) => id === school.id);
      expect(row).toEqual(await summaryOf(school.id));
    });
  });
});
