/**
 * Refresh-token rotation: telling a session its owner closed from a stolen one.
 *
 * Closing sessions must really close them, whatever runs at the same moment;
 * but an old phone waking up with the token of a closed session is not a thief,
 * and must not sign its owner out of the computer they are working on.
 */
import { UserRole, type User } from '@prisma/client';
import { render } from '@react-email/render';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashRefreshToken } from '../src/auth/utils/token.utils';
import { AccountsHarness, FIXTURE_PASSWORD, type TestSession } from './support/accounts-harness';
import { heldOpen } from './support/held-open';

// Several of them sign in and out many times, with hashes that cost what they cost for real.
vi.setConfig({ testTimeout: 20_000 });

const NEW_PASSWORD = 'Another-Secret-2026';
/** Past the 30 s during which a late tab may still use the token it held. */
const PAST_GRACE_MS = 31_000;
/** Enough rounds for a race between two requests to show up. */
const RACE_ROUNDS = 8;
const TIME_TO_REACH_THE_LOCK_MS = 300;

describe('Refresh-token rotation (e2e)', () => {
  let harness: AccountsHarness;
  let user: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('session-rotation');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    const school = await harness.createSchool();
    user = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
  });

  /** Refreshes once and returns the token the session goes on with. */
  async function renew(refreshToken: string): Promise<string> {
    const res = await harness.refresh(refreshToken).expect(200);
    return res.body.refreshToken;
  }

  /** As if everything done so far had been done that much earlier. */
  async function letTimePass(): Promise<void> {
    await harness.prisma.$executeRaw`
      UPDATE "refresh_tokens"
      SET "createdAt" = "createdAt" - ${PAST_GRACE_MS} * interval '1 millisecond',
          "revokedAt" = "revokedAt" - ${PAST_GRACE_MS} * interval '1 millisecond'
      WHERE "userId" = ${user.id}`;
  }

  function changePassword(session: TestSession) {
    return harness.http
      .post('/api/users/me/password')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .send({ currentPassword: FIXTURE_PASSWORD, newPassword: NEW_PASSWORD });
  }

  function revokeSession(by: TestSession, sessionId: string) {
    return harness.http
      .delete(`/api/users/me/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${by.accessToken}`);
  }

  async function sessionId(refreshToken: string): Promise<string> {
    const row = await harness.prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashRefreshToken(refreshToken) },
    });
    return row.id;
  }

  function liveSessions(): Promise<number> {
    return harness.prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } });
  }

  async function listedSessions(by: TestSession): Promise<string[]> {
    const { body } = await harness.http
      .get('/api/users/me/sessions')
      .set('Authorization', `Bearer ${by.accessToken}`)
      .expect(200);
    return body.map(({ id }: { id: string }) => id);
  }

  /** Two pages of one browser refresh together: it keeps one answer, nobody knows which. */
  async function renewFromTwoTabs(refreshToken: string): Promise<[string, string]> {
    return [await renew(refreshToken), await renew(refreshToken)];
  }

  function auditCount(action: string): Promise<number> {
    return harness.prisma.auditLog.count({ where: { userId: user.id, action } });
  }

  describe('a session its owner closed', () => {
    it('gets a plain 401 after being revoked from another device', async () => {
      const phone = await harness.login(user);
      const laptop = await harness.login(user);
      await revokeSession(laptop, await sessionId(phone.refreshToken)).expect(204);

      await harness.refresh(phone.refreshToken).expect(401);
      await harness.refresh(phone.refreshToken).expect(401);

      await harness.refresh(laptop.refreshToken).expect(200);
      expect(await auditCount('auth.token_reuse_detected')).toBe(0);
      expect(await auditCount('auth.refresh.revoked_token')).toBe(2);
    });

    it('does not disturb the new session after a password change', async () => {
      const phone = await harness.login(user);
      const laptop = await harness.login(user);
      await changePassword(laptop).expect(204);
      const newSession = await harness.login(user, NEW_PASSWORD);

      // The phone keeps its old token and replays it at every start.
      await harness.refresh(phone.refreshToken).expect(401);
      await harness.refresh(phone.refreshToken).expect(401);

      await harness.refresh(newSession.refreshToken).expect(200);
    });

    it('does not disturb the new session after a password reset', async () => {
      const phone = await harness.login(user);
      await harness.http.post('/api/auth/password/forgot').send({ email: user.email }).expect(204);
      const [mail] = await harness.eventually(
        () => harness.mailsTo(user.email),
        (mails) => mails.length > 0,
      );
      const text = await render(mail!.template, { plainText: true });
      const token = /token=([A-Za-z0-9_-]+)/.exec(text)?.[1];
      await harness.http
        .post('/api/auth/password/reset')
        .send({ token, newPassword: NEW_PASSWORD })
        .expect(200);
      const newSession = await harness.login(user, NEW_PASSWORD);

      await harness.refresh(phone.refreshToken).expect(401);

      await harness.refresh(newSession.refreshToken).expect(200);
    });

    it('stays closed for a device that is one rotation behind', async () => {
      // The answer to its last refresh never reached the phone.
      const phone = await harness.login(user);
      const lost = await renew(phone.refreshToken);
      await letTimePass();
      const laptop = await harness.login(user);
      await revokeSession(laptop, await sessionId(lost)).expect(204);

      await harness.refresh(phone.refreshToken).expect(401);

      await harness.refresh(laptop.refreshToken).expect(200);
      expect(await auditCount('auth.token_reuse_detected')).toBe(0);
    });

    it('can be revoked from a list loaded before it was renewed', async () => {
      const phone = await harness.login(user);
      const laptop = await harness.login(user);
      const listedId = await sessionId(phone.refreshToken);
      const renewed = await renew(await renew(phone.refreshToken));

      await revokeSession(laptop, listedId).expect(204);

      await harness.refresh(renewed).expect(401);
      await revokeSession(laptop, listedId).expect(404);
    });

    it('cannot be closed by somebody else', async () => {
      const mine = await harness.login(user);
      const colleague = await harness.createAccount(user.tenantId, UserRole.SCHOOL_ADMIN);
      const theirs = await harness.login(colleague);

      await revokeSession(theirs, await sessionId(mine.refreshToken)).expect(404);

      await harness.refresh(mine.refreshToken).expect(200);
    });
  });

  describe('the grace window', () => {
    it('does not reopen a session closed by a password change', async () => {
      const session = await harness.login(user);
      await renew(session.refreshToken);
      await changePassword(session).expect(204);

      await harness.refresh(session.refreshToken).expect(401);

      expect(await liveSessions()).toBe(0);
    });

    it('does not reopen a session closed by its owner', async () => {
      const phone = await harness.login(user);
      const laptop = await harness.login(user);
      const renewed = await renew(phone.refreshToken);
      await revokeSession(laptop, await sessionId(renewed)).expect(204);

      await harness.refresh(phone.refreshToken).expect(401);

      expect(await liveSessions()).toBe(1);
    });

    it('does not reopen a session after logout', async () => {
      const session = await harness.login(user);
      const renewed = await renew(session.refreshToken);
      await harness.http.post('/api/auth/logout').send({ refreshToken: renewed }).expect(204);

      await harness.refresh(session.refreshToken).expect(401);

      expect(await liveSessions()).toBe(0);
    });

    it('serves two tabs refreshing at the same moment', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const session = await harness.login(user);

        const [first, second] = await Promise.all([
          harness.refresh(session.refreshToken).then((res) => res),
          harness.refresh(session.refreshToken).then((res) => res),
        ]);

        expect([first.status, second.status]).toEqual([200, 200]);
        expect(first.body.refreshToken).not.toBe(second.body.refreshToken);
        await renew(first.body.refreshToken);
        await renew(second.body.refreshToken);
      }
      expect(await auditCount('auth.token_reuse_detected')).toBe(0);
    });
  });

  describe('a browser whose two tabs refreshed together', () => {
    it.each([
      ['first', 0],
      ['second', 1],
    ])('is one session, closed for good when it kept the %s answer', async (_which, kept) => {
      const laptop = await harness.login(user);
      const browser = await harness.login(user);
      const answers = await renewFromTwoTabs(browser.refreshToken);

      const laptopId = await sessionId(laptop.refreshToken);
      const others = (await listedSessions(laptop)).filter((id) => id !== laptopId);
      expect(others).toHaveLength(1);
      await revokeSession(laptop, others[0]!).expect(204);

      await harness.refresh(answers[kept]!).expect(401);
      await harness.refresh(laptop.refreshToken).expect(200);
    });

    it('signs out whichever answer it kept', async () => {
      const browser = await harness.login(user);
      const [, kept] = await renewFromTwoTabs(browser.refreshToken);

      await harness.http.post('/api/auth/logout').send({ refreshToken: kept }).expect(204);

      expect(await liveSessions()).toBe(0);
    });

    it('is not signed out when neither answer reached it', async () => {
      const browser = await harness.login(user);
      const [first, second] = await renewFromTwoTabs(browser.refreshToken);
      await letTimePass();

      await renew(await renew(browser.refreshToken));

      expect(await liveSessions()).toBe(1);
      expect(await auditCount('auth.token_reuse_detected')).toBe(0);
      await harness.refresh(first).expect(401);
      await harness.refresh(second).expect(401);
    });
  });

  describe('an answer that never reached the device', () => {
    it.each([
      ['first', 0],
      ['second', 1],
    ])('may follow two tabs refreshing together, when it kept the %s', async (_which, kept) => {
      const browser = await harness.login(user);
      const answers = await renewFromTwoTabs(browser.refreshToken);
      await renew(answers[kept]!);
      await letTimePass();

      await renew(await renew(answers[kept]!));

      expect(await liveSessions()).toBe(1);
      expect(await auditCount('auth.token_reuse_detected')).toBe(0);
    });

    it('does not sign its owner out, however long after it asks again', async () => {
      const phone = await harness.login(user);
      const laptop = await harness.login(user);
      await renew(phone.refreshToken);
      await letTimePass();

      const again = await renew(phone.refreshToken);

      await renew(again);
      await renew(laptop.refreshToken);
      expect(await auditCount('auth.token_reuse_detected')).toBe(0);
    });

    it('raises the alarm when somebody does hold the token that was lost', async () => {
      const phone = await harness.login(user);
      const intercepted = await renew(phone.refreshToken);
      await letTimePass();
      const again = await renew(phone.refreshToken);
      expect(await liveSessions()).toBe(1);

      await harness.refresh(intercepted).expect(401);

      await harness.refresh(again).expect(401);
      expect(await liveSessions()).toBe(0);
    });

    it.each([
      ['the alarm closed everything', (intercepted: string) => harness.refresh(intercepted)],
      ['a new password did', () => harness.login(user).then((laptop) => changePassword(laptop))],
    ])('no longer signs its owner out once %s', async (_when, closeEverything) => {
      const phone = await harness.login(user);
      const intercepted = await renew(phone.refreshToken);
      await letTimePass();
      await renew(phone.refreshToken);
      await closeEverything(intercepted);
      expect(await liveSessions()).toBe(0);
      const { passwordChangedAt } = await harness.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      const newSession = await harness.login(user, passwordChangedAt ? NEW_PASSWORD : undefined);

      await harness.refresh(intercepted).expect(401);

      await harness.refresh(newSession.refreshToken).expect(200);
    });

    it('serves every page that comes back at the same moment', async () => {
      const browser = await harness.login(user);
      await renew(browser.refreshToken);
      await letTimePass();

      const pages = await Promise.all([1, 2, 3].map(() => renew(browser.refreshToken)));

      for (const token of pages) await renew(token);
    });

    it('may be lost several times in a row', async () => {
      const phone = await harness.login(user);
      for (let round = 0; round < 3; round += 1) {
        await renew(phone.refreshToken);
        await letTimePass();
      }

      await renew(await renew(phone.refreshToken));

      expect(await liveSessions()).toBe(1);
    });
  });

  describe('a stolen token', () => {
    it('closes every session when it comes back after the real one moved on', async () => {
      const session = await harness.login(user);
      const other = await harness.login(user);
      const renewed = await renew(await renew(session.refreshToken));
      await letTimePass();

      await harness.refresh(session.refreshToken).expect(401);

      expect(await liveSessions()).toBe(0);
      await harness.refresh(renewed).expect(401);
      await harness.refresh(other.refreshToken).expect(401);
      expect(await auditCount('auth.token_reuse_detected')).toBe(1);
    });

    it('closes every session when another device had it replaced', async () => {
      const session = await harness.login(user);
      const theirs = await harness
        .refresh(session.refreshToken)
        .set('User-Agent', 'somebody else')
        .expect(200);
      await letTimePass();

      await harness.refresh(session.refreshToken).expect(401);

      await harness.refresh(theirs.body.refreshToken).expect(401);
      expect(await liveSessions()).toBe(0);
    });

    it('is recognised after two tabs had it replaced together', async () => {
      const browser = await harness.login(user);
      const [, kept] = await renewFromTwoTabs(browser.refreshToken);
      const current = await renew(kept);
      await letTimePass();

      await harness.refresh(browser.refreshToken).expect(401);

      await harness.refresh(current).expect(401);
      expect(await liveSessions()).toBe(0);
      expect(await auditCount('auth.token_reuse_detected')).toBe(1);
    });

    it('is recognised however far behind it is', async () => {
      const session = await harness.login(user);
      let latest = session.refreshToken;
      for (let hop = 0; hop < 12; hop += 1) latest = await renew(latest);
      await letTimePass();

      await harness.refresh(session.refreshToken).expect(401);

      await harness.refresh(latest).expect(401);
      expect(await liveSessions()).toBe(0);
    });

    it('cannot sign its owner out again once everything was closed', async () => {
      const session = await harness.login(user);
      await renew(await renew(session.refreshToken));
      await letTimePass();
      await harness.refresh(session.refreshToken).expect(401);
      const newSession = await harness.login(user);

      await harness.refresh(session.refreshToken).expect(401);

      await harness.refresh(newSession.refreshToken).expect(200);
    });
  });

  describe('closing while a refresh is in flight', () => {
    it('makes the refresh wait for a closing already under way', async () => {
      const session = await harness.login(user);
      const commit = await heldOpen(harness, async (tx) => {
        const now = new Date();
        await tx.user.update({ where: { id: user.id }, data: { passwordChangedAt: now } });
        await tx.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: now },
        });
      });

      const refresh = harness.refresh(session.refreshToken).then((res) => res);
      await new Promise((resolve) => setTimeout(resolve, TIME_TO_REACH_THE_LOCK_MS));
      await commit();

      expect((await refresh).status).toBe(401);
      expect(await liveSessions()).toBe(0);
    });

    it('leaves nothing alive after a logout', async () => {
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const session = await harness.login(user);

        await Promise.all([
          harness.refresh(session.refreshToken).then((res) => res),
          harness.http.post('/api/auth/logout').send({ refreshToken: session.refreshToken }),
        ]);

        expect(await liveSessions()).toBe(0);
      }
    });

    it('leaves nothing alive after a password change', async () => {
      let password = FIXTURE_PASSWORD;
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        const session = await harness.login(user, password);
        const next = `${NEW_PASSWORD}-${round}`;

        const [changed] = await Promise.all([
          harness.http
            .post('/api/users/me/password')
            .set('Authorization', `Bearer ${session.accessToken}`)
            .send({ currentPassword: password, newPassword: next }),
          harness.refresh(session.refreshToken).then((res) => res),
        ]);
        expect(changed.status).toBe(204);
        password = next;

        expect(await liveSessions()).toBe(0);
      }
    });
  });
});
