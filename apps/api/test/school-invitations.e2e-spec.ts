/**
 * The invitation of a director opens the school that was prepared for them, whoever
 * prepared it, and never a second one. It can only be used once, by the person it was
 * written for, and never replaces an account somebody already uses.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { randomBytes } from 'node:crypto';
import { UserRole, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { InviteTokensService } from '../src/admin/invite-tokens.service';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

interface PreparedSchool {
  id: string;
  slug: string;
  directorEmail: string;
  token: string;
}

const HAS_ACCOUNT = { code: 'INVITEE_ALREADY_HAS_ACCOUNT' };
const PAST = new Date(Date.now() - 1_000);

describe('Joining a school with an invitation (e2e)', () => {
  let api: AccountsHarness;
  let platform: User;
  let tokens: Record<'platform' | 'agent', string>;

  beforeAll(async () => {
    api = await AccountsHarness.start('invitations');
    platform = await api.createAccount(null, UserRole.SUPER_ADMIN);
    const agent = await api.createAccount(null, UserRole.COMMERCIAL);
    tokens = {
      platform: (await api.login(platform)).accessToken,
      agent: (await api.login(agent)).accessToken,
    };
  });

  afterAll(() => api.stop());

  const tokenOf = (url: string): string => new URL(url).searchParams.get('token')!;

  async function prepareSchool(by: keyof typeof tokens): Promise<PreparedSchool> {
    const directorEmail = api.email('directrice');
    const slug = `${api.scope}-${directorEmail.split('@')[0]}`;
    const path = by === 'platform' ? '/api/admin/tenants' : '/api/commercial/organizations';
    const { body } = await api.http
      .post(path)
      .auth(tokens[by], { type: 'bearer' })
      .send({
        name: 'École des Oliviers',
        slug,
        type: 'PRIMARY_SCHOOL',
        adminEmail: directorEmail,
        adminFirstName: 'Leïla',
        adminLastName: 'Provisoire',
      })
      .expect(201);
    const { id } = body.tenant ?? body.organization;
    return { id, slug, directorEmail, token: tokenOf(body.invite.url) };
  }

  /** Another link for the same school, as when the first one was lost. */
  async function anotherLink(school: PreparedSchool): Promise<string> {
    const invite = await api.moduleRef
      .get(InviteTokensService)
      .create(platform.id, { invitedEmail: school.directorEmail }, {}, { tenantId: school.id });
    return invite.token;
  }

  const register = (inviteToken: string, email: string, more: object = {}) =>
    api.http.post('/api/auth/register').send({
      inviteToken,
      admin: { email, password: FIXTURE_PASSWORD, firstName: 'Leïla', lastName: 'Trabelsi' },
      ...more,
    });

  const accountsOf = (tenantId: string): Promise<User[]> =>
    api.prisma.user.findMany({ where: { tenantId } });
  const countSchools = (): Promise<number> =>
    api.prisma.tenant.count({ where: { slug: { startsWith: api.scope } } });

  it.each(['platform', 'agent'] as const)(
    'opens the school prepared by the %s, and creates no other',
    async (by) => {
      const school = await prepareSchool(by);
      const schools = await countSchools();

      const { body } = await register(school.token, school.directorEmail).expect(201);

      expect(body.tenant).toMatchObject({ id: school.id, slug: school.slug });
      expect(await countSchools()).toBe(schools);
      const accounts = await accountsOf(school.id);
      expect(accounts).toHaveLength(1);
      expect(accounts[0]).toMatchObject({
        id: body.user.id,
        email: school.directorEmail,
        role: UserRole.SCHOOL_ADMIN,
        lastName: 'Trabelsi',
        emailVerifiedAt: expect.any(Date),
      });
      const invite = await api.prisma.inviteToken.findFirstOrThrow({
        where: { tenantId: school.id },
      });
      expect(invite).toMatchObject({
        consumedAt: expect.any(Date),
        consumedByUserId: body.user.id,
      });
      await api.login({ email: school.directorEmail });
    },
  );

  it('does not mind the details of a school typed for nothing, even its own address', async () => {
    const school = await prepareSchool('platform');
    const typed = { name: 'Oliviers', slug: school.slug, type: 'KINDERGARTEN' };

    const { body } = await register(school.token, school.directorEmail, { tenant: typed }).expect(
      201,
    );

    expect(body.tenant).toMatchObject({ id: school.id, name: 'École des Oliviers' });
  });

  it('is used once, even twice at the same moment', async () => {
    const school = await prepareSchool('platform');

    const answers = await Promise.all([
      register(school.token, school.directorEmail),
      register(school.token, school.directorEmail),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 400]);
    expect(answers.find(({ status }) => status === 400)?.body.code).toBe('INVITE_TOKEN_CONSUMED');
    expect(await accountsOf(school.id)).toHaveLength(1);
  });

  describe('when the address already has an account in the school', () => {
    let school: PreparedSchool;

    beforeEach(async () => {
      school = await prepareSchool('platform');
    });

    async function expectNothingChanged(token: string, before: User[]): Promise<void> {
      const { body } = await register(token, school.directorEmail).expect(409);

      expect(body).toMatchObject(HAS_ACCOUNT);
      expect(await accountsOf(school.id)).toEqual(before);
      const pending = await api.prisma.inviteToken.count({
        where: { tenantId: school.id, consumedAt: null },
      });
      expect(pending).toBeGreaterThan(0);
    }

    it('leaves the director who already joined as they are', async () => {
      const lost = await anotherLink(school);
      await register(school.token, school.directorEmail).expect(201);

      await expectNothingChanged(lost, await accountsOf(school.id));
    });

    it('leaves the account of somebody who signed in without the invitation', async () => {
      await api.prisma.user.updateMany({
        where: { tenantId: school.id },
        data: { lastLoginAt: new Date() },
      });

      await expectNothingChanged(school.token, await accountsOf(school.id));
    });

    it('gives nobody the account of a teacher', async () => {
      await api.prisma.user.updateMany({
        where: { tenantId: school.id },
        data: { role: UserRole.TEACHER },
      });

      await expectNothingChanged(school.token, await accountsOf(school.id));
    });

    it('does not open a closed account again', async () => {
      await api.prisma.user.updateMany({
        where: { tenantId: school.id },
        data: { deletedAt: new Date() },
      });

      await expectNothingChanged(school.token, await accountsOf(school.id));
    });
  });

  it('opens nothing once the school is gone', async () => {
    const school = await prepareSchool('platform');
    await api.prisma.tenant.update({ where: { id: school.id }, data: { deletedAt: new Date() } });

    const { body } = await register(school.token, school.directorEmail).expect(400);

    expect(body.code).toBe('INVITE_TOKEN_EXPIRED');
  });

  it('says that an invitation is not valid before anything about the school typed with it', async () => {
    const { slug } = await prepareSchool('platform');

    const { body } = await register(randomBytes(32).toString('base64url'), api.email(), {
      tenant: { name: 'Une autre', slug, type: 'PRIMARY_SCHOOL' },
    }).expect(400);

    expect(body.code).toBe('INVITE_TOKEN_UNKNOWN');
  });

  describe('looking an invitation up', () => {
    const lookup = (token: string) => api.http.post('/api/auth/invites/lookup').send({ token });

    it.each(['platform', 'agent'] as const)(
      'names the school prepared by the %s, and who is invited',
      async (by) => {
        const school = await prepareSchool(by);

        const { body } = await lookup(school.token).expect(200);

        expect(body).toEqual({
          bound: true,
          organizationName: 'École des Oliviers',
          invitedEmail: school.directorEmail,
          intendedRole: UserRole.SCHOOL_ADMIN,
        });
      },
    );

    it('tells apart an invitation to create a school', async () => {
      const { body: invite } = await api.http
        .post('/api/admin/invite-tokens')
        .auth(tokens.platform, { type: 'bearer' })
        .send({})
        .expect(201);

      const { body } = await lookup(invite.token).expect(200);

      expect(body).toEqual({
        bound: false,
        organizationName: null,
        invitedEmail: null,
        intendedRole: UserRole.SCHOOL_ADMIN,
      });
    });

    it('answers the same thing for a link unknown, used, out of date or of a school gone', async () => {
      const used = await prepareSchool('platform');
      await register(used.token, used.directorEmail).expect(201);
      const outdated = await prepareSchool('platform');
      await api.prisma.inviteToken.updateMany({
        where: { tenantId: outdated.id },
        data: { expiresAt: PAST },
      });
      const gone = await prepareSchool('platform');
      await api.prisma.tenant.update({ where: { id: gone.id }, data: { deletedAt: PAST } });

      const answers = [];
      for (const token of [
        randomBytes(32).toString('base64url'),
        used.token,
        outdated.token,
        gone.token,
      ]) {
        const { status, body } = await lookup(token);
        answers.push({ status, code: body.code, message: body.message });
      }

      expect(new Set(answers.map((answer) => JSON.stringify(answer))).size).toBe(1);
      expect(answers[0]).toMatchObject({ status: 404, code: 'INVITE_NOT_USABLE' });
    });

    it('does not use the invitation up', async () => {
      const school = await prepareSchool('agent');
      await lookup(school.token).expect(200);

      await register(school.token, school.directorEmail).expect(201);
    });
  });

  describe('the invitations of the platform', () => {
    const invitations = () =>
      api.http.get('/api/admin/invite-tokens').auth(tokens.platform, { type: 'bearer' });
    const invite = (body: object) =>
      api.http
        .post('/api/admin/invite-tokens')
        .auth(tokens.platform, { type: 'bearer' })
        .send(body);

    it('tell which school each one opens', async () => {
      const school = await prepareSchool('platform');
      const invitedEmail = api.email('fondatrice');
      await invite({ invitedEmail }).expect(201);

      const { body } = await invitations().expect(200);

      const to = (email: string) =>
        (body as { invitedEmail: string }[]).find((item) => item.invitedEmail === email);
      expect(to(school.directorEmail)).toMatchObject({
        tenantId: school.id,
        organizationName: 'École des Oliviers',
      });
      expect(to(invitedEmail)).toMatchObject({ tenantId: null, organizationName: null });
    });

    it.each([UserRole.TEACHER, UserRole.PARENT, UserRole.STAFF, UserRole.SUPER_ADMIN])(
      'are never sent to a %s, who could not answer them',
      async (intendedRole) => {
        await invite({ invitedEmail: api.email('autre'), intendedRole }).expect(400);
      },
    );
  });
});
