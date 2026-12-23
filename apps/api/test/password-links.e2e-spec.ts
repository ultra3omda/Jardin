/**
 * Links sent by e-mail: choosing a password, confirming an address, joining
 * with an invitation. Each works once, and a new password ends the older ones.
 */
import { createId } from '@paralleldrive/cuid2';
import { TenantType, UserRole, type User } from '@prisma/client';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EmailVerificationService } from '../src/auth/email-verification.service';
import { generateRefreshToken, hashRefreshToken } from '../src/auth/utils/token.utils';
import { ResendService, type SendResult } from '../src/common/email/resend.service';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

const NEW_PASSWORD = 'Another-Secret-2026';
const OTHER_PASSWORD = 'Yet-Another-Secret-7';
const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_TO_SEND_MS = 200;
/** Links the same person can be sent within some hours. */
const LINKS_ON_REQUEST = 5;
/** And within a day, whether they use them or not. */
const LINKS_IN_A_DAY = 10;

describe('Single-use links (e2e)', () => {
  let harness: AccountsHarness;
  let user: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('password-links');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    const school = await harness.createSchool();
    user = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function askForLink(email: string): Promise<void> {
    await harness.http.post('/api/auth/password/forgot').send({ email }).expect(204);
  }

  /** Asks for a link and reads it in the mail. */
  async function receiveLink(): Promise<string> {
    harness.outbox.length = 0;
    await askForLink(user.email);
    return harness.tokenMailedTo(user.email);
  }

  async function reset(token: string, newPassword: string): Promise<Response> {
    return harness.http.post('/api/auth/password/reset').send({ token, newPassword });
  }

  describe('asking for a link', () => {
    it('is answered without waiting for the mail to leave', async () => {
      const send = vi
        .spyOn(harness.moduleRef.get(ResendService), 'send')
        .mockReturnValue(new Promise(() => undefined));

      await askForLink(user.email);

      await harness.eventually(
        () => send.mock.calls.length,
        (calls) => calls === 1,
      );
    });

    it('is answered the same when the mail cannot leave', async () => {
      const send = vi
        .spyOn(harness.moduleRef.get(ResendService), 'send')
        .mockRejectedValue(new Error('provider down'));

      await askForLink(user.email);

      await harness.eventually(
        () => send.mock.calls.length,
        (calls) => calls === 1,
      );
    });

    it('sends a few at most to the same person, even asked for at the same moment', async () => {
      await Promise.all(Array.from({ length: 2 * LINKS_ON_REQUEST }, () => askForLink(user.email)));

      await harness.eventually(
        () => harness.mailsTo(user.email).length,
        (sent) => sent >= LINKS_ON_REQUEST,
      );
      await new Promise((resolve) => setTimeout(resolve, TIME_TO_SEND_MS));
      expect(harness.mailsTo(user.email)).toHaveLength(LINKS_ON_REQUEST);
    });

    it('sends one more to somebody who used those they asked for', async () => {
      for (let round = 0; round < LINKS_ON_REQUEST; round += 1) {
        const res = await reset(await receiveLink(), `Another-Secret-${round}`);
        expect(res.status).toBe(200);
      }

      await expect(receiveLink()).resolves.toBeTruthy();
    });

    it('stops after ten in a day, or using them would let anybody empty the mail quota', async () => {
      const used = (hoursAgo: number) => ({
        id: createId(),
        userId: user.id,
        tokenHash: hashRefreshToken(generateRefreshToken()),
        expiresAt: new Date(),
        consumedAt: new Date(),
        createdAt: new Date(Date.now() - (hoursAgo / 24) * DAY_MS),
      });
      await harness.prisma.passwordResetToken.createMany({
        data: Array.from({ length: LINKS_IN_A_DAY }, (_, index) => used(index)),
      });

      await askForLink(user.email);
      await new Promise((resolve) => setTimeout(resolve, TIME_TO_SEND_MS));
      expect(harness.mailsTo(user.email)).toEqual([]);

      await harness.prisma.passwordResetToken.updateMany({
        where: { userId: user.id },
        data: { createdAt: new Date(Date.now() - DAY_MS) },
      });
      await expect(receiveLink()).resolves.toBeTruthy();
    });

    it.each<[string, () => Promise<SendResult>]>([
      ['refuses', () => Promise.resolve({ success: false, error: 'rate_limit_exceeded' })],
      ['does not answer', () => Promise.reject(new Error('provider down'))],
    ])('does not count the mails that the provider %s', async (_what, answer) => {
      const send = vi
        .spyOn(harness.moduleRef.get(ResendService), 'send')
        .mockImplementation(answer);
      for (let round = 0; round < LINKS_ON_REQUEST; round += 1) await askForLink(user.email);
      await harness.eventually(
        () => harness.prisma.passwordResetToken.count({ where: { userId: user.id } }),
        (links) => send.mock.calls.length === LINKS_ON_REQUEST && links === 0,
      );
      send.mockRestore();

      await expect(receiveLink()).resolves.toBeTruthy();
    });

    it('writes to nobody for an unknown address, a closed account or a removed school', async () => {
      const removed = await harness.createSchool({ deletedAt: new Date() });
      const orphan = await harness.createAccount(removed.id, UserRole.TEACHER);
      const closed = await harness.createAccount(user.tenantId, UserRole.TEACHER, {
        deletedAt: new Date(),
      });
      const recipients = [harness.email('nobody'), orphan.email, closed.email];

      for (const email of recipients) await askForLink(email);
      await new Promise((resolve) => setTimeout(resolve, TIME_TO_SEND_MS));

      expect(recipients.flatMap((email) => harness.mailsTo(email))).toEqual([]);
    });
  });

  describe('a link to choose a password', () => {
    it('works once, even when used twice at the same moment', async () => {
      const token = await receiveLink();

      const answers = await Promise.all([reset(token, NEW_PASSWORD), reset(token, OTHER_PASSWORD)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
      expect(answers.find(({ status }) => status === 400)!.body.code).toBe(
        'PASSWORD_RESET_TOKEN_CONSUMED',
      );
      const chosen = answers[0]!.status === 200 ? NEW_PASSWORD : OTHER_PASSWORD;
      await expect(harness.login(user, chosen)).resolves.toBeDefined();
    });

    it('ends the links sent before it', async () => {
      const older = await receiveLink();
      const latest = await receiveLink();
      expect((await reset(latest, NEW_PASSWORD)).status).toBe(200);

      const refused = await reset(older, OTHER_PASSWORD);

      expect([refused.status, refused.body.code]).toEqual([400, 'PASSWORD_RESET_TOKEN_CONSUMED']);
      await expect(harness.login(user, NEW_PASSWORD)).resolves.toBeDefined();
    });

    it('still works after a more recent one was asked for', async () => {
      const older = await receiveLink();
      await receiveLink();

      expect((await reset(older, NEW_PASSWORD)).status).toBe(200);
    });

    it('is ended by a password changed from the profile', async () => {
      const token = await receiveLink();
      const { accessToken } = await harness.login(user);
      await harness.http
        .post('/api/users/me/password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ currentPassword: FIXTURE_PASSWORD, newPassword: NEW_PASSWORD })
        .expect(204);

      const refused = await reset(token, OTHER_PASSWORD);

      expect([refused.status, refused.body.code]).toEqual([400, 'PASSWORD_RESET_TOKEN_CONSUMED']);
    });

    it('does not end the links of somebody else', async () => {
      const token = await receiveLink();
      const colleague = await harness.createAccount(user.tenantId, UserRole.TEACHER);
      await askForLink(colleague.email);
      const theirs = await harness.tokenMailedTo(colleague.email);

      expect((await reset(token, NEW_PASSWORD)).status).toBe(200);

      expect((await reset(theirs, NEW_PASSWORD)).status).toBe(200);
    });

    it('is of no use once the account is closed', async () => {
      const token = await receiveLink();
      await harness.prisma.user.update({
        where: { id: user.id },
        data: { deletedAt: new Date() },
      });

      const refused = await reset(token, NEW_PASSWORD);

      expect([refused.status, refused.body.code]).toEqual([400, 'PASSWORD_RESET_TOKEN_UNKNOWN']);
    });

    it('stays of no use when the account is reopened', async () => {
      const teacher = await harness.createAccount(user.tenantId, UserRole.TEACHER);
      await askForLink(teacher.email);
      const token = await harness.tokenMailedTo(teacher.email);
      const { accessToken } = await harness.login(user);
      for (const isActive of [false, true]) {
        await harness.http
          .patch(`/api/users/teachers/${teacher.id}`)
          .auth(accessToken, { type: 'bearer' })
          .send({ isActive })
          .expect(200);
      }

      const refused = await reset(token, NEW_PASSWORD);

      expect([refused.status, refused.body.code]).toEqual([400, 'PASSWORD_RESET_TOKEN_CONSUMED']);
    });
  });

  it('a link to confirm an address works once, even when used twice at the same moment', async () => {
    const newcomer = await harness.createAccount(user.tenantId, UserRole.SCHOOL_ADMIN, {
      emailVerifiedAt: null,
    });
    await harness.moduleRef.get(EmailVerificationService).mintAndSend(newcomer);
    const token = await harness.tokenMailedTo(newcomer.email);

    const answers = await Promise.all(
      [1, 2].map(async () => harness.http.post('/api/auth/email/verify').send({ token })),
    );

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
    expect(answers.find(({ status }) => status === 400)!.body.code).toBe(
      'EMAIL_VERIFICATION_TOKEN_CONSUMED',
    );
  });

  it('an invitation opens one school, even when used twice at the same moment', async () => {
    const owner = await harness.createAccount(null, UserRole.SUPER_ADMIN);
    const inviteToken = generateRefreshToken();
    const invite = await harness.prisma.inviteToken.create({
      data: {
        id: createId(),
        tokenHash: hashRefreshToken(inviteToken),
        intendedRole: UserRole.SCHOOL_ADMIN,
        createdById: owner.id,
        expiresAt: new Date(Date.now() + DAY_MS),
      },
    });
    const register = async (slug: string): Promise<Response> =>
      harness.http.post('/api/auth/register').send({
        inviteToken,
        tenant: { name: 'École', slug, type: TenantType.PRIMARY_SCHOOL },
        admin: {
          email: harness.email('director'),
          firstName: 'Prénom',
          lastName: 'Nom',
          password: NEW_PASSWORD,
        },
      });

    const answers = await Promise.all([
      register(`${harness.scope}-first`),
      register(`${harness.scope}-second`),
    ]);

    expect(answers.map(({ status }) => status).sort()).toEqual([201, 400]);
    expect(answers.find(({ status }) => status === 400)!.body.code).toBe('INVITE_TOKEN_CONSUMED');
    const winner = answers.find(({ status }) => status === 201)!;
    const consumed = await harness.prisma.inviteToken.findUnique({ where: { id: invite.id } });
    expect(consumed?.consumedByUserId).toBe(winner.body.user.id);
    const opened = await harness.prisma.tenant.count({
      where: { slug: { in: [`${harness.scope}-first`, `${harness.scope}-second`] } },
    });
    expect(opened).toBe(1);
  });
});
