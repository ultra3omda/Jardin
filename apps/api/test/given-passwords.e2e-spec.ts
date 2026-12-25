/**
 * The password an account was given by its school: the ones made of the first
 * name and four digits, which the schools handed out before they were made at
 * random, open nothing until their owner has chosen another one.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

const GIVEN = 'prénom4821';
const CHOSEN = 'Un-Autre-Secret-2026';

describe('Passwords given by a school (e2e)', () => {
  let harness: AccountsHarness;

  const signIn = (email: string, password: string) =>
    harness.http.post('/api/auth/login').send({ email, password });

  beforeAll(async () => {
    harness = await AccountsHarness.start('given-passwords');
  });

  afterAll(async () => {
    await harness.stop();
  });

  it('lets in with the one its owner chooses, not with the old one', async () => {
    const school = await harness.createSchool();
    const parent = await harness.createAccount(school.id, UserRole.PARENT, {
      password: GIVEN,
      emailVerifiedAt: null,
    });

    const { body } = await signIn(parent.email, GIVEN).expect(403);
    expect(body.code).toBe('GIVEN_PASSWORD_EXPIRED');

    await harness.http.post('/api/auth/password/forgot').send({ email: parent.email }).expect(204);
    const token = await harness.tokenMailedTo(parent.email);
    await harness.http
      .post('/api/auth/password/reset')
      .send({ token, newPassword: CHOSEN })
      .expect(200);

    await signIn(parent.email, GIVEN).expect(401);
    await signIn(parent.email, CHOSEN).expect(200);
  });

  it('keeps the account of somebody who already used it', async () => {
    const school = await harness.createSchool();
    const teacher = await harness.createAccount(school.id, UserRole.TEACHER, { password: GIVEN });

    await signIn(teacher.email, GIVEN).expect(200);
  });
});
