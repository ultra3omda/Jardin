/**
 * What the platform and the sales agents change, and its trace: kept together or
 * not at all. Somebody who signs in is never refused for the sake of a trace.
 */
import { TenantType, UserRole, type User } from '@prisma/client';
import type request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { AccountsHarness, FIXTURE_PASSWORD, type TestSession } from './support/accounts-harness';

// As on the server: a request has no transaction of its own to undo its changes.
vi.hoisted(() => vi.stubEnv('RLS_SESSION_ENABLED', 'false'));

interface Person extends TestSession {
  account: User;
}

describe('A change and its trace (e2e)', () => {
  let api: AccountsHarness;
  let platform: Person;
  let agent: Person;
  let sequence = 0;

  async function signIn(role: UserRole): Promise<Person> {
    const account = await api.createAccount(null, role);
    return { account, ...(await api.login(account)) };
  }

  beforeAll(async () => {
    api = await AccountsHarness.start('traces');
    platform = await signIn(UserRole.SUPER_ADMIN);
    agent = await signIn(UserRole.COMMERCIAL);
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    vi.unstubAllEnvs();
    await api.stop();
  });

  const send = (who: Person, method: 'post' | 'patch' | 'delete', path: string, body = {}) =>
    api.http[method](`/api/${path}`).auth(who.accessToken, { type: 'bearer' }).send(body);

  const newSchool = () => {
    sequence += 1;
    return {
      name: `École tracée ${sequence}`,
      slug: `${api.scope}-traced-${sequence}`,
      type: TenantType.PRIMARY_SCHOOL,
      adminEmail: api.email('directrice'),
      adminFirstName: 'Lina',
      adminLastName: 'Ben Ali',
    };
  };

  /** What the database holds about an address, or about a school registered with it. */
  const known = async ({ adminEmail, slug = '' }: { adminEmail: string; slug?: string }) => ({
    schools: await api.prisma.tenant.count({ where: { slug } }),
    accounts: await api.prisma.user.findMany({
      where: { email: adminEmail },
      select: { deletedAt: true, emailVerifiedAt: true },
    }),
    invitations: await api.prisma.inviteToken.findMany({
      where: { invitedEmail: adminEmail },
      select: { id: true, expiresAt: true, consumedAt: true },
    }),
  });

  /** Refused, with nothing changed in what `read` gives, when this trace is lost. */
  async function expectNothingWithout(
    action: string,
    change: () => request.Test,
    read: () => Promise<unknown>,
  ): Promise<void> {
    const before = await read();
    const journal = api.moduleRef.get(AuditTrailService);
    const record = journal.record.bind(journal);
    const lost = vi.fn(() => Promise.reject(new Error('the journal is down')));
    vi.spyOn(journal, 'record').mockImplementation((event, ...others) =>
      event.action === action ? lost() : record(event, ...others),
    );

    await change().expect(500);

    expect(lost).toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(await read()).toEqual(before);
  }

  it.each([
    ['the platform', 'admin/tenants', () => platform, 'admin.tenant.created'],
    ['a sales agent', 'commercial/organizations', () => agent, 'commercial.organization.created'],
  ])('no school is left when %s registers one', async (_who, path, who, action) => {
    const school = newSchool();

    await expectNothingWithout(
      action,
      () => send(who(), 'post', path, school),
      () => known(school),
    );
  });

  it('no account is opened, nor closed, for a sales agent', async () => {
    const adminEmail = api.email('agent');
    const body = {
      email: adminEmail,
      password: FIXTURE_PASSWORD,
      firstName: 'Sami',
      lastName: 'Trabelsi',
    };

    await expectNothingWithout(
      'commercial.agent.created',
      () => send(platform, 'post', 'commercial/agents', body),
      () => known({ adminEmail }),
    );

    const { email, id } = await api.createAccount(null, UserRole.COMMERCIAL);
    await expectNothingWithout(
      'commercial.agent.deactivated',
      () => send(platform, 'patch', `commercial/agents/${id}`, { isActive: false }),
      () => known({ adminEmail: email }),
    );
  });

  it('no invitation is written, ended or replaced', async () => {
    const adminEmail = api.email('invitee');
    await expectNothingWithout(
      'admin.invite_token.mint',
      () => send(platform, 'post', 'admin/invite-tokens', { invitedEmail: adminEmail }),
      () => known({ adminEmail }),
    );

    const school = newSchool();
    const { body } = await send(platform, 'post', 'admin/tenants', school).expect(201);
    await expectNothingWithout(
      'admin.invite_token.revoke',
      () => send(platform, 'delete', `admin/invite-tokens/${body.invite.id}`),
      () => known(school),
    );
    await expectNothingWithout(
      'admin.invite_token.replace',
      () => send(platform, 'post', `admin/tenants/${body.tenant.id}/resend-invite`),
      () => known(school),
    );
  });

  it('no director enters a school', async () => {
    const school = newSchool();
    const { body } = await send(platform, 'post', 'admin/tenants', school).expect(201);
    const inviteToken = new URL(body.invite.url).searchParams.get('token');
    const admin = {
      email: school.adminEmail,
      password: FIXTURE_PASSWORD,
      firstName: 'Lina',
      lastName: 'Ben Ali',
    };

    await expectNothingWithout(
      'auth.register',
      () => api.http.post('/api/auth/register').send({ inviteToken, admin }),
      () => known(school),
    );
  });

  it('nobody of a list is given an account', async () => {
    const [adminEmail, parentEmail] = [api.email('teacher'), api.email('parent')];
    const school = await api.createSchool();
    const director = await api.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    const { accessToken } = await api.login(director);
    const persona = { role: 'TEACHER', email: adminEmail, firstName: 'Sami', lastName: 'Trabelsi' };

    await expectNothingWithout(
      'admin.tenant.personas_seeded',
      () => send(platform, 'post', `admin/tenants/${school.id}/personas`, { personas: [persona] }),
      () => known({ adminEmail }),
    );
    await expectNothingWithout(
      'import.completed',
      () =>
        api.http
          .post('/api/imports/parents?dryRun=false')
          .auth(accessToken, { type: 'bearer' })
          .attach('file', Buffer.from(`Prénom,Nom,E-mail\nLina,Haddad,${parentEmail}`), 'p.csv'),
      () => known({ adminEmail: parentEmail }),
    );
  });

  it('people still sign in', async () => {
    const director = await api.createAccount((await api.createSchool()).id, UserRole.SCHOOL_ADMIN);
    const create = vi
      .spyOn(api.prisma.auditLog, 'create')
      .mockRejectedValue(new Error('the journal is down'));

    const { accessToken } = await api.login(director);

    expect(create).toHaveBeenCalled();
    expect(accessToken).toEqual(expect.any(String));
  });
});
