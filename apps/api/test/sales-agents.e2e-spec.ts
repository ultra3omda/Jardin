/**
 * What a sales agent does with the schools they signed: follow them, invite the director
 * again, attach the contract later. And what the platform does with an agent who leaves.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { TenantType, UserRole, type User } from '@prisma/client';
import type request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { InviteTokensService } from '../src/admin/invite-tokens.service';
import { R2Service } from '../src/common/r2/r2.service';
import { AccountsHarness, FIXTURE_PASSWORD, type TestSession } from './support/accounts-harness';

interface Person extends TestSession {
  account: User;
}

const CONTRACT = {
  reference: 'KL-0042',
  fileName: 'contrat.pdf',
  signedAt: '2026-05-20',
  startDate: '2026-06-01',
};

describe('Sales agents (e2e)', () => {
  let api: AccountsHarness;
  let platform: Person;
  let agent: Person;
  let colleague: Person;
  let sequence = 0;

  async function signIn(role: UserRole): Promise<Person> {
    const account = await api.createAccount(null, role);
    return { account, ...(await api.login(account)) };
  }

  beforeAll(async () => {
    api = await AccountsHarness.start('agents');
    platform = await signIn(UserRole.SUPER_ADMIN);
    agent = await signIn(UserRole.COMMERCIAL);
    colleague = await signIn(UserRole.COMMERCIAL);
  });

  beforeEach(() => {
    const storage = api.moduleRef.get(R2Service);
    vi.spyOn(storage, 'signedPutUrl').mockImplementation((key) =>
      Promise.resolve(`https://storage.test/put/${key}`),
    );
    vi.spyOn(storage, 'signedGetUrl').mockImplementation((key) =>
      Promise.resolve(`https://storage.test/get/${key}`),
    );
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(() => api.stop());

  const get = (who: Person, path: string): request.Test =>
    api.http.get(`/api/commercial/${path}`).auth(who.accessToken, { type: 'bearer' });
  const post = (who: Person, path: string, body: object = {}): request.Test =>
    api.http.post(`/api/commercial/${path}`).auth(who.accessToken, { type: 'bearer' }).send(body);
  const patch = (who: Person, path: string, body: object): request.Test =>
    api.http.patch(`/api/commercial/${path}`).auth(who.accessToken, { type: 'bearer' }).send(body);

  const newSchool = (): { slug: string; adminEmail: string } & Record<string, string> => {
    sequence += 1;
    return {
      name: `École signée ${sequence}`,
      slug: `${api.scope}-signed-${sequence}`,
      type: TenantType.PRIMARY_SCHOOL,
      adminEmail: api.email('directrice'),
      adminFirstName: 'Lina',
      adminLastName: 'Ben Ali',
    };
  };

  /** A school registered by an agent, whose director has not answered yet. */
  async function sign(
    who: Person,
    contract?: object,
  ): Promise<{ id: string; adminEmail: string; token: string }> {
    const school = newSchool();
    const { body } = await post(who, 'organizations', { ...school, contract }).expect(201);
    return {
      id: body.organization.id,
      adminEmail: school.adminEmail,
      token: tokenOf(body.invite.url),
    };
  }

  /** The key given with the link to send a file to. */
  async function uploadedBy(who: Person): Promise<string> {
    const { body } = await post(who, 'contracts/upload-url', {
      fileName: CONTRACT.fileName,
      contentType: 'application/pdf',
      size: 184_320,
    }).expect(201);
    return body.fileKey;
  }

  const tokenOf = (url: string): string => new URL(url).searchParams.get('token')!;

  async function opens(token: string): Promise<boolean> {
    const { status } = await api.http.post('/api/auth/invites/lookup').send({ token });
    return status === 200;
  }

  const register = (token: string, email: string): request.Test =>
    api.http.post('/api/auth/register').send({
      inviteToken: token,
      admin: { email, firstName: 'Lina', lastName: 'Ben Ali', password: FIXTURE_PASSWORD },
    });

  const expireInvites = (tenantId: string): Promise<unknown> =>
    api.prisma.inviteToken.updateMany({ where: { tenantId }, data: { expiresAt: new Date(0) } });

  async function listedBy(who: Person): Promise<string[]> {
    const { body } = await get(who, 'organizations').expect(200);
    return (body as { id: string }[]).map(({ id }) => id);
  }

  describe('registering a school', () => {
    it.each([
      ['reserved', 400, 'SLUG_RESERVED', () => Promise.resolve('admin')],
      ['taken', 409, 'SLUG_TAKEN', async () => (await api.createSchool()).slug],
    ])('refuses an address that is %s', async (_, status, code, slugOf) => {
      const { body } = await post(agent, 'organizations', {
        ...newSchool(),
        slug: await slugOf(),
      }).expect(status);
      expect(body.code).toBe(code);
    });
  });

  describe('following the schools they signed', () => {
    it('opens what it lists, with or without a contract', async () => {
      const withContract = await sign(agent, { ...CONTRACT, fileKey: await uploadedBy(agent) });
      const without = await sign(agent);

      expect(await listedBy(agent)).toEqual(expect.arrayContaining([withContract.id, without.id]));
      for (const [school, contractsCount] of [
        [withContract, 1],
        [without, 0],
      ] as const) {
        const { body } = await get(agent, `organizations/${school.id}`).expect(200);
        expect(body).toMatchObject({
          id: school.id,
          contractsCount,
          inviteStatus: 'pending',
          invitedEmail: school.adminEmail,
        });
      }
      await get(agent, `organizations/${withContract.id}/contract`).expect(200);
      const { body } = await get(agent, `organizations/${without.id}/contract`).expect(404);
      expect(body.code).toBe('CONTRACT_NOT_FOUND');
    });

    it('never reaches the school of a colleague', async () => {
      const school = await sign(agent, { ...CONTRACT, fileKey: await uploadedBy(agent) });
      const contract = { ...CONTRACT, fileKey: await uploadedBy(colleague) };

      expect(await listedBy(colleague)).not.toContain(school.id);
      const refused = [
        get(colleague, `organizations/${school.id}`),
        get(colleague, `organizations/${school.id}/contract`),
        post(colleague, `organizations/${school.id}/contract`, contract),
        post(colleague, `organizations/${school.id}/resend-invite`),
      ];
      for (const answer of refused) {
        expect((await answer.expect(403)).body.code).toBe('ORGANIZATION_NOT_OWNED');
      }
      expect(await opens(school.token)).toBe(true);
      expect(await api.prisma.contract.count({ where: { tenantId: school.id } })).toBe(1);
    });

    it('is open to the platform, whoever signed', async () => {
      const school = await sign(agent);

      expect(await listedBy(platform)).toContain(school.id);
      await get(platform, `organizations/${school.id}`).expect(200);
    });

    it('answers that a school does not exist', async () => {
      const { body } = await get(agent, 'organizations/unknown').expect(404);
      expect(body.code).toBe('ORGANIZATION_NOT_FOUND');
    });

    it('rests on a trace that belongs to no school: an agent reads no other', async () => {
      const school = await sign(agent);

      const traces = await api.prisma.auditLog.findMany({
        where: {
          action: 'commercial.organization.created',
          metadata: { path: ['tenantId'], equals: school.id },
        },
      });

      expect(traces).toEqual([
        expect.objectContaining({ userId: agent.account.id, tenantId: null }),
      ]);
    });
  });

  describe('inviting the director again', () => {
    it('sends another link when the first one has run out', async () => {
      const school = await sign(agent);
      await expireInvites(school.id);
      const before = await get(agent, `organizations/${school.id}`);
      expect(before.body.inviteStatus).toBe('expired');

      const { body } = await post(agent, `organizations/${school.id}/resend-invite`).expect(201);

      expect(body).toMatchObject({ invitedEmail: school.adminEmail, emailSent: true });
      const joined = await register(tokenOf(body.url), school.adminEmail).expect(201);
      expect(joined.body.tenant.id).toBe(school.id);
      const after = await get(agent, `organizations/${school.id}`);
      expect(after.body.inviteStatus).toBe('consumed');
    });

    it('goes to another address when the first one was wrong', async () => {
      const school = await sign(agent);
      const right = api.email('la-bonne-adresse');

      const { body } = await post(agent, `organizations/${school.id}/resend-invite`, {
        email: right,
      }).expect(201);

      expect(body.invitedEmail).toBe(right);
      expect(api.mailsTo(right)).toHaveLength(1);
      expect(await opens(school.token)).toBe(false);
      const { body: seen } = await get(agent, `organizations/${school.id}`);
      expect(seen.invitedEmail).toBe(right);
    });

    it.each(['agent', 'platform'] as const)(
      'refuses the %s once somebody directs the school',
      async (who) => {
        const school = await sign(agent);
        await register(school.token, school.adminEmail).expect(201);

        const { body } = await post(
          who === 'agent' ? agent : platform,
          `organizations/${school.id}/resend-invite`,
        ).expect(400);

        expect(body.code).toBe('TENANT_ALREADY_ONBOARDED');
      },
    );

    it('is still refused when another director was invited since', async () => {
      const school = await sign(agent);
      await register(school.token, school.adminEmail).expect(201);
      await api.moduleRef
        .get(InviteTokensService)
        .create(platform.account.id, { invitedEmail: api.email() }, {}, { tenantId: school.id });

      await post(agent, `organizations/${school.id}/resend-invite`).expect(400);

      const { body } = await get(agent, `organizations/${school.id}`);
      expect(body.inviteStatus).toBe('consumed');
    });
  });

  describe('attaching the contract later', () => {
    it('keeps it with the school', async () => {
      const school = await sign(agent);
      const fileKey = await uploadedBy(agent);

      const { body } = await post(agent, `organizations/${school.id}/contract`, {
        ...CONTRACT,
        fileKey,
      }).expect(201);

      expect(body).toMatchObject({ reference: CONTRACT.reference, fileName: CONTRACT.fileName });
      const download = await get(agent, `organizations/${school.id}/contract`).expect(200);
      expect(download.body).toEqual({
        url: `https://storage.test/get/${fileKey}`,
        fileName: CONTRACT.fileName,
      });
      const trace = await api.prisma.auditLog.findFirst({
        where: {
          action: 'commercial.contract.attached',
          metadata: { path: ['tenantId'], equals: school.id },
        },
      });
      expect(trace).toMatchObject({ userId: agent.account.id, tenantId: null });
    });

    it('takes no file but one just sent by the same person', async () => {
      const [school, other] = [await sign(agent), await sign(agent)];
      const used = await uploadedBy(agent);
      await post(agent, `organizations/${other.id}/contract`, { ...CONTRACT, fileKey: used });

      for (const fileKey of [await uploadedBy(colleague), used, 'contracts/neversent.pdf']) {
        const { body } = await post(agent, `organizations/${school.id}/contract`, {
          ...CONTRACT,
          fileKey,
        }).expect(400);
        expect(body.code).toBe('CONTRACT_FILE_UNKNOWN');

        await post(agent, 'organizations', {
          ...newSchool(),
          contract: { ...CONTRACT, fileKey },
        }).expect(400);
      }
      expect(await api.prisma.contract.count({ where: { tenantId: school.id } })).toBe(0);
    });

    it.each(['exports/a/b.zip', 'contracts/../exports/a.pdf', 'contracts/a.zip'])(
      'refuses what is not the key of a contract: %s',
      async (fileKey) => {
        const school = await sign(agent);
        await post(agent, `organizations/${school.id}/contract`, { ...CONTRACT, fileKey }).expect(
          400,
        );
        await post(agent, 'organizations', {
          ...newSchool(),
          contract: { ...CONTRACT, fileKey },
        }).expect(400);
      },
    );

    it('never gives a link to a stored file that is not a contract', async () => {
      const school = await sign(agent, { ...CONTRACT, fileKey: await uploadedBy(agent) });
      await api.prisma.contract.updateMany({
        where: { tenantId: school.id },
        data: { fileKey: 'exports/somebody/data.zip' },
      });

      const { body } = await get(agent, `organizations/${school.id}/contract`).expect(404);

      expect(body.code).toBe('CONTRACT_NOT_FOUND');
    });
  });

  describe('an agent who leaves', () => {
    let leaver: Person;

    beforeEach(async () => {
      leaver = await signIn(UserRole.COMMERCIAL);
    });

    const emailsOf = async (path: string): Promise<string[]> => {
      const { body } = await get(platform, path).expect(200);
      return (body as { email: string }[]).map(({ email }) => email);
    };

    it('is signed out at once, and cannot come back', async () => {
      const { id, email } = leaver.account;

      const { body } = await patch(platform, `agents/${id}`, { isActive: false }).expect(200);

      expect(body).toMatchObject({ id, email, isActive: false });
      await api.refresh(leaver.refreshToken).expect(401);
      await api.http
        .post('/api/auth/login')
        .send({ email, password: FIXTURE_PASSWORD })
        .expect(401);
      expect(await emailsOf('agents')).not.toContain(email);
      expect(await emailsOf('agents?includeInactive=true')).toContain(email);
      expect(
        await api.prisma.auditLog.findFirst({
          where: { action: 'commercial.agent.deactivated', userId: platform.account.id },
        }),
      ).toMatchObject({ tenantId: null, metadata: { commercialId: id } });
    });

    it('can be let in again', async () => {
      const { id, email } = leaver.account;
      await patch(platform, `agents/${id}`, { isActive: false }).expect(200);

      const { body } = await patch(platform, `agents/${id}`, { isActive: true }).expect(200);

      expect(body.isActive).toBe(true);
      await api.login({ email });
      await api.refresh(leaver.refreshToken).expect(401);
    });

    it('leaves the schools they signed in place', async () => {
      const school = await sign(leaver);
      await patch(platform, `agents/${leaver.account.id}`, { isActive: false }).expect(200);

      expect(await listedBy(platform)).toContain(school.id);
      expect(await opens(school.token)).toBe(true);
    });

    it('is not registered a second time: the closed account is the one to reopen', async () => {
      const { id, email } = leaver.account;
      await patch(platform, `agents/${id}`, { isActive: false }).expect(200);

      const { body } = await post(platform, 'agents', {
        email,
        firstName: 'Sami',
        lastName: 'Ben Ali',
        password: FIXTURE_PASSWORD,
      }).expect(409);

      expect(body).toMatchObject({ code: 'ACCOUNT_DEACTIVATED', accountId: id });
      expect(await api.prisma.user.count({ where: { email } })).toBe(1);
    });

    it('is the only kind of account the route touches', async () => {
      const school = await api.createSchool();
      const others = [
        platform.account,
        await api.createAccount(school.id, UserRole.SCHOOL_ADMIN),
        { id: 'unknown' },
      ];

      for (const { id } of others) {
        const { body } = await patch(platform, `agents/${id}`, { isActive: false }).expect(404);
        expect(body.code).toBe('ACCOUNT_NOT_FOUND');
      }
      await api.refresh(platform.refreshToken).expect(200);
      platform = { ...platform, ...(await api.login(platform.account)) };
    });

    it('is for the platform alone, with a real yes or no', async () => {
      const { id } = leaver.account;
      await patch(agent, `agents/${id}`, { isActive: false }).expect(403);
      await patch(platform, `agents/${id}`, { isActive: 'false' }).expect(400);
      await patch(platform, `agents/${id}`, {}).expect(400);
      await api.refresh(leaver.refreshToken).expect(200);
    });
  });
});
