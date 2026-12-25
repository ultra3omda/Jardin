/**
 * Who may call what. A route that does not say who it is for is open to every
 * account, whatever its role: this is where it shows.
 */
import { UserRole } from '@prisma/client';
import { afterAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { routesOf, type Route } from './support/routes';

/** For people who have no account, or cannot sign in yet, and for the bank. */
const OPEN_TO_THE_WORLD = [
  'GET /health',
  'GET /payments/callback',
  'GET /payments/return',
  'GET /public/tenant-brand/:slug',
  'POST /auth/demo-login',
  'POST /auth/email/verify',
  'POST /auth/invites/lookup',
  'POST /auth/login',
  'POST /auth/logout',
  'POST /auth/password/forgot',
  'POST /auth/password/reset',
  'POST /auth/refresh',
  'POST /auth/register',
  'POST /public/demo-request',
];

/** What everybody does with their own account, and reads that is meant for them. */
const OPEN_TO_EVERY_ACCOUNT = [
  'DELETE /users/me/push-token',
  'DELETE /users/me/sessions/:id',
  'GET /announcements',
  'GET /auth/me',
  'GET /notifications',
  'GET /notifications/unread-count',
  'GET /users/me',
  'GET /users/me/notification-preferences',
  'GET /users/me/sessions',
  'PATCH /users/me',
  'PATCH /users/me/notification-preferences',
  'POST /auth/email/resend',
  'POST /crash-reports',
  'POST /document-links',
  'POST /notifications/:id/read',
  'POST /notifications/read-all',
  'POST /users/me/delete',
  'POST /users/me/export',
  'POST /users/me/password',
  'PUT /users/me/push-token',
];

const PLATFORM_ROLES: UserRole[] = [UserRole.SUPER_ADMIN, UserRole.COMMERCIAL];

describe('Access to the routes (e2e)', async () => {
  const harness = await AccountsHarness.start('access');
  const routes = routesOf(harness.app);
  afterAll(() => harness.stop());

  it('opens to the world and to every account only what is meant for them', () => {
    const openTo = (access: Route['access']): string[] =>
      routes.filter((route) => route.access === access).map(({ name }) => name);

    expect(openTo('public').sort()).toEqual(OPEN_TO_THE_WORLD);
    expect(openTo('signed-in').sort()).toEqual(OPEN_TO_EVERY_ACCOUNT);
  });

  it('asks everywhere else who is calling', async () => {
    const answers = await callAll(routes.filter(({ access }) => access !== 'public'));

    expect(answers.filter(({ status }) => status !== 401)).toEqual([]);
  });

  it.each(Object.values(UserRole))('refuses a %s what is for the others', async (role) => {
    const school = PLATFORM_ROLES.includes(role) ? null : (await harness.createSchool()).id;
    const { accessToken } = await harness.login(await harness.createAccount(school, role));
    const forbidden = routes.filter(
      ({ access }) => Array.isArray(access) && !access.includes(role),
    );

    const answers = await callAll(forbidden, accessToken);

    expect(answers.length).toBeGreaterThan(0);
    expect(answers.filter(({ status }) => status !== 403)).toEqual([]);
  });

  async function callAll(
    asked: Route[],
    accessToken?: string,
  ): Promise<Array<{ name: string; status: number }>> {
    const answers = [];
    for (const { name, method, path } of asked) {
      const request = harness.http[method](`/api${path.replace(/:\w+/g, 'any')}`);
      if (accessToken) request.set('Authorization', `Bearer ${accessToken}`);
      answers.push({ name, status: (await request).status });
    }
    return answers;
  }
});
