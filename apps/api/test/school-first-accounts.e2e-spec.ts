/**
 * The first accounts the platform opens in a school, besides its director: each person
 * must be able to get in with what they receive.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

describe('First accounts of a school (e2e)', () => {
  let api: AccountsHarness;
  let platformToken: string;

  const open = (schoolId: string, personas: object[]) =>
    api.http
      .post(`/api/admin/tenants/${schoolId}/personas`)
      .auth(platformToken, { type: 'bearer' })
      .send({ personas });

  beforeAll(async () => {
    api = await AccountsHarness.start('first-accounts');
    const platform = await api.createAccount(null, UserRole.SUPER_ADMIN);
    platformToken = (await api.login(platform)).accessToken;
  });

  afterAll(() => api.stop());

  it.each([UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT])(
    'lets a %s choose a password and sign in',
    async (role) => {
      const school = await api.createSchool();
      const email = api.email('nouveau');

      const person = { role, email, firstName: 'Sami', lastName: 'Hadj' };
      const { body } = await open(school.id, [person]).expect(201);

      expect(body).toEqual({ created: [{ email, role }], skipped: [] });
      await api.http
        .post('/api/auth/password/reset')
        .send({ token: await api.tokenMailedTo(email), newPassword: FIXTURE_PASSWORD })
        .expect(200);
      await api.login({ email });
    },
  );

  it.each([UserRole.SCHOOL_ADMIN, UserRole.COMMERCIAL, UserRole.SUPER_ADMIN])(
    'refuses to open a %s that way, and opens nobody else of the list',
    async (role) => {
      const school = await api.createSchool();
      const person = (email: string) => ({ email, firstName: 'Sami', lastName: 'Hadj' });

      await open(school.id, [
        { ...person(api.email('teacher')), role: UserRole.TEACHER },
        { ...person(api.email('other')), role },
      ]).expect(400);

      expect(await api.prisma.user.count({ where: { tenantId: school.id } })).toBe(0);
    },
  );
});
