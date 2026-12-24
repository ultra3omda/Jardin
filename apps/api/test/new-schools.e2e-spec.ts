/**
 * What a school gets when it is created, whoever creates it: the platform team,
 * a sales person, or the director who registers with an invitation.
 */
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

describe('Creating a school (e2e)', () => {
  let api: AccountsHarness;
  let superAdmin: string;
  let commercial: string;

  beforeAll(async () => {
    api = await AccountsHarness.start('new-schools');
    const tokenOf = async (role: UserRole) =>
      (await api.login(await api.createAccount(null, role))).accessToken;
    superAdmin = await tokenOf(UserRole.SUPER_ADMIN);
    commercial = await tokenOf(UserRole.COMMERCIAL);
  });

  afterAll(() => api.stop());

  const school = (slug: string) => ({ name: 'École des Oliviers', slug, type: 'PRIMARY_SCHOOL' });
  const director = () => ({
    adminEmail: api.email('directrice'),
    adminFirstName: 'Leïla',
    adminLastName: 'Test',
  });

  async function register(slug: string) {
    const email = api.email('invitee');
    const invite = await api.http
      .post('/api/admin/invite-tokens')
      .auth(superAdmin, { type: 'bearer' })
      .send({ invitedEmail: email });
    return api.http.post('/api/auth/register').send({
      inviteToken: invite.body.token,
      tenant: school(slug),
      admin: { email, password: FIXTURE_PASSWORD, firstName: 'Leïla', lastName: 'Test' },
    });
  }

  const ways: Record<
    string,
    (slug: string) => Promise<{ status: number; body: { code?: string } }>
  > = {
    'the platform team': async (slug) =>
      api.http
        .post('/api/admin/tenants')
        .auth(superAdmin, { type: 'bearer' })
        .send({ ...school(slug), ...director() }),
    'a sales person': async (slug) =>
      api.http
        .post('/api/commercial/organizations')
        .auth(commercial, { type: 'bearer' })
        .send({ ...school(slug), ...director() }),
    'an invited director': register,
  };

  it.each(Object.keys(ways))('lives at the time of Tunisia when created by %s', async (who) => {
    const slug = `${api.scope}-${Object.keys(ways).indexOf(who)}`;

    expect((await ways[who]!(slug)).status).toBe(201);
    expect(await api.prisma.tenant.findUniqueOrThrow({ where: { slug } })).toMatchObject({
      timezone: 'Africa/Tunis',
    });
  });

  describe.each(Object.keys(ways))('for %s', (who) => {
    it.each([
      ['of a site of Klasso', () => 'app-preprod'],
      // Klasso sends no mail for a demo: a real school would never hear from it.
      ['of a public demo', () => `demo-${api.scope}`],
    ])('cannot take the address %s', async (_, slugOf) => {
      const slug = slugOf();
      const answer = await ways[who]!(slug);

      expect(answer).toMatchObject({ status: 400, body: { code: 'SLUG_RESERVED' } });
      expect(await api.prisma.tenant.findUnique({ where: { slug } })).toBeNull();
    });
  });
});
