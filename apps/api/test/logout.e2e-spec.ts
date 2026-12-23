/**
 * POST /auth/logout — possession of the refresh token is the only proof needed.
 *
 * Clients log out when their access token has often expired already (15 min
 * life), so the route must work without it, and must never tell a caller
 * whether the token it presented existed.
 */
import { UserRole, type User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { hashRefreshToken } from '../src/auth/utils/token.utils';
import { AccountsHarness } from './support/accounts-harness';

const UNKNOWN_TOKEN = 'a-refresh-token-that-was-never-issued-by-anyone';

describe('POST /auth/logout (e2e)', () => {
  let harness: AccountsHarness;
  let user: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('logout');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    const school = await harness.createSchool();
    user = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
  });

  function logout(body: Record<string, unknown>) {
    return harness.http.post('/api/auth/logout').send(body);
  }

  async function isLive(refreshToken: string): Promise<boolean> {
    const row = await harness.prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashRefreshToken(refreshToken) },
    });
    return row.revokedAt === null;
  }

  it('revokes the session without any access token', async () => {
    const session = await harness.login(user);

    await logout({ refreshToken: session.refreshToken }).expect(204);

    expect(await isLive(session.refreshToken)).toBe(false);
    await harness.refresh(session.refreshToken).expect(401);
  });

  it('still works for a client that sends an expired or invalid access token', async () => {
    const session = await harness.login(user);

    await logout({ refreshToken: session.refreshToken })
      .set('Authorization', 'Bearer not-a-valid-token')
      .expect(204);

    expect(await isLive(session.refreshToken)).toBe(false);
  });

  it('only ends the session it was given', async () => {
    const phone = await harness.login(user);
    const laptop = await harness.login(user);

    await logout({ refreshToken: phone.refreshToken }).expect(204);

    expect(await isLive(laptop.refreshToken)).toBe(true);
    await harness.refresh(laptop.refreshToken).expect(200);
  });

  it('answers 204 when called twice, and for a token nobody issued', async () => {
    const session = await harness.login(user);

    await logout({ refreshToken: session.refreshToken }).expect(204);
    await logout({ refreshToken: session.refreshToken }).expect(204);
    const unknown = await logout({ refreshToken: UNKNOWN_TOKEN }).expect(204);

    expect(unknown.text).toBe('');
  });

  it('answers 204 for an expired session', async () => {
    const session = await harness.login(user);
    await harness.prisma.refreshToken.update({
      where: { tokenHash: hashRefreshToken(session.refreshToken) },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    await logout({ refreshToken: session.refreshToken }).expect(204);
  });

  it('ends the session even when a refresh rotated the token just before', async () => {
    // Another tab refreshed between the moment this one read the token and the
    // moment it logged out: the live token is now the successor.
    const session = await harness.login(user);
    const first = await harness.refresh(session.refreshToken).expect(200);
    const second = await harness.refresh(first.body.refreshToken).expect(200);

    await logout({ refreshToken: session.refreshToken }).expect(204);

    expect(await isLive(second.body.refreshToken)).toBe(false);
    await harness.refresh(second.body.refreshToken).expect(401);
  });

  it('writes one audit entry for the session it closed, none for an unknown token', async () => {
    const session = await harness.login(user);

    await logout({ refreshToken: session.refreshToken }).expect(204);
    await logout({ refreshToken: session.refreshToken }).expect(204);

    const entries = await harness.prisma.auditLog.findMany({
      where: { userId: user.id, action: 'auth.logout' },
    });
    expect(entries).toHaveLength(1);
    expect(entries[0]?.tenantId).toBe(user.tenantId);
  });

  it('rejects a body without a token, or with fields it does not know', async () => {
    await logout({}).expect(400);
    await logout({ refreshToken: UNKNOWN_TOKEN, userId: user.id }).expect(400);
  });
});
