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

      const { body } = await api.http
        .post(`/api/admin/tenants/${school.id}/personas`)
        .auth(platformToken, { type: 'bearer' })
        .send({ personas: [{ role, email, firstName: 'Sami', lastName: 'Hadj' }] })
        .expect(201);

      expect(body).toEqual({ created: [{ email, role }], skipped: [] });
      await api.http
        .post('/api/auth/password/reset')
        .send({ token: await api.tokenMailedTo(email), newPassword: FIXTURE_PASSWORD })
        .expect(200);
      await api.login({ email });
    },
  );
});
