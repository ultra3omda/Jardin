/**
 * Who may write to whom. A family writes to the teachers and to the direction:
 * it can neither reach the other families, nor learn their e-mail address.
 */
import { UserRole, type User } from '@prisma/client';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

const { PARENT, SCHOOL_ADMIN, STAFF, TEACHER } = UserRole;

describe('Starting a conversation (e2e)', () => {
  let harness: AccountsHarness;
  let schoolId: string;
  let parent: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('conversations');
  });

  afterAll(() => harness.stop());

  beforeEach(async () => {
    schoolId = (await harness.createSchool()).id;
    parent = await harness.createAccount(schoolId, PARENT);
  });

  async function writeTo(from: User, recipientUserId: string): Promise<Response> {
    const { accessToken } = await harness.login(from);
    return harness.http
      .post('/api/messaging/conversations')
      .auth(accessToken, { type: 'bearer' })
      .send({ recipientUserId });
  }

  it.each([TEACHER, SCHOOL_ADMIN])('lets a family write to a %s', async (role) => {
    const person = await harness.createAccount(schoolId, role);

    expect((await writeTo(parent, person.id)).status).toBe(200);
  });

  it.each([PARENT, STAFF])(
    'answers a family looking for a %s as if there was nobody',
    async (role) => {
      const person = await harness.createAccount(schoolId, role);

      const refused = await writeTo(parent, person.id);
      const nobody = await writeTo(parent, 'nobody');

      expect(refused.status).toBe(404);
      expect(refused.body).toEqual(nobody.body);
    },
  );

  it('lets a family go on with whoever wrote to it first', async () => {
    const person = await harness.createAccount(schoolId, STAFF);
    const started = await writeTo(person, parent.id);

    const found = await writeTo(parent, person.id);

    expect([found.status, found.body.id]).toEqual([200, started.body.id]);
  });

  it.each([TEACHER, STAFF, SCHOOL_ADMIN])('lets a %s write to a family', async (role) => {
    const person = await harness.createAccount(schoolId, role);

    expect((await writeTo(person, parent.id)).status).toBe(200);
  });
});
