import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { AuthTrailService } from '../core/auth-trail.service';
import { CredentialsService } from './credentials.service';
import { LoginAttemptsService } from './login-attempts.service';

vi.mock('bcrypt', async (importOriginal) => {
  const actual = await importOriginal<typeof bcrypt>();
  return { ...actual, compare: vi.fn(actual.compare) };
});

const ROUNDS = 5;
const PASSWORD = 'Correct-Horse-42';
const LOGIN = { email: 'someone@school.test', password: PASSWORD };
const PLACE = '203.0.113.20';
const MINUTE_MS = 60_000;
const compare = vi.mocked(bcrypt.compare);

interface FakeAccount {
  id: string;
  tenantId: string | null;
  role: UserRole;
  firstName: string;
  emailVerifiedAt: Date | null;
  passwordHash: string;
  lastLoginAt: Date | null;
  passwordChangedAt: Date | null;
  tenant: { slug: string } | null;
}

function account(index: number, overrides: Partial<FakeAccount> = {}): FakeAccount {
  return {
    id: `user-${index}`,
    tenantId: `school-${index}`,
    role: UserRole.PARENT,
    firstName: 'Yasmine',
    emailVerifiedAt: null,
    passwordHash: bcrypt.hashSync(`password-${index}`, 4),
    lastLoginAt: null,
    passwordChangedAt: null,
    tenant: { slug: `school-${index}` },
    ...overrides,
  };
}

/** Enough wrong passwords from one place for it to have to wait. */
const tooManyFailures = (minutesAgo = 0) =>
  Array.from({ length: 10 }, () => ({
    ip: PLACE,
    createdAt: new Date(Date.now() - minutesAgo * MINUTE_MS),
  }));

describe('CredentialsService', () => {
  const prisma = {
    user: { findMany: vi.fn() },
    auditLog: { create: vi.fn(), groupBy: vi.fn() },
    /** The wrong passwords already tried. */
    $queryRaw: vi.fn(),
  };
  let service: CredentialsService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.auditLog.create.mockResolvedValue({});
    prisma.$queryRaw.mockReset().mockResolvedValue([]);
    prisma.auditLog.groupBy.mockResolvedValue([]);
    const client = prisma as unknown as PrismaService;
    service = new CredentialsService(
      client,
      new LoginAttemptsService(client, new AuthTrailService(client, new TenantContextService())),
      new ConfigService({ bcryptRounds: ROUNDS }),
    );
  });

  it('checks a hash of the configured cost for an e-mail nobody uses', async () => {
    prisma.user.findMany.mockResolvedValueOnce([]);

    await expect(service.authenticate(LOGIN, {})).rejects.toMatchObject({ status: 401 });

    expect(compare).toHaveBeenCalledOnce();
    expect(bcrypt.getRounds(compare.mock.calls[0]![1])).toBe(ROUNDS);
  });

  it('checks no password for whoever has to wait', async () => {
    prisma.user.findMany.mockResolvedValueOnce([account(1)]);
    prisma.$queryRaw.mockResolvedValueOnce(tooManyFailures());

    await expect(service.authenticate(LOGIN, { ip: PLACE })).rejects.toMatchObject({
      status: 403,
      response: { code: 'ACCOUNT_TEMPORARILY_LOCKED' },
    });

    expect(compare).not.toHaveBeenCalled();
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'auth.login.locked', userId: 'user-1' }),
    });
  });

  it.each([
    ['the right password', PASSWORD],
    ['a wrong one', 'Not-The-Password-1'],
  ])('answers the same to %s when those sent with it have failed', async (_what, password) => {
    const mine = account(1, { passwordHash: bcrypt.hashSync(PASSWORD, 4) });
    prisma.user.findMany.mockResolvedValueOnce([mine]);
    prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce(tooManyFailures());

    await expect(service.authenticate({ ...LOGIN, password }, { ip: PLACE })).rejects.toMatchObject(
      { status: 403, response: { code: 'ACCOUNT_TEMPORARILY_LOCKED' } },
    );

    expect(prisma.auditLog.create.mock.calls.map(([{ data }]) => data.action)).toEqual([
      'auth.login.locked',
    ]);
  });

  it('starts the count again only for the account whose password changed', async () => {
    const guessed = account(1, { passwordHash: bcrypt.hashSync(PASSWORD, 4) });
    const changed = account(2, { passwordChangedAt: new Date(Date.now() - MINUTE_MS) });
    prisma.user.findMany.mockResolvedValueOnce([guessed, changed]);
    prisma.$queryRaw.mockResolvedValue(tooManyFailures(2));

    await expect(service.authenticate(LOGIN, { ip: PLACE })).rejects.toMatchObject({ status: 401 });

    expect(compare.mock.calls.map(([, hash]) => hash)).toEqual([changed.passwordHash]);
  });

  describe('with the first name and four digits, as schools used to give', () => {
    const GIVEN = 'yasmine4821';
    const EXPIRED = { status: 403, response: { code: 'GIVEN_PASSWORD_EXPIRED' } };
    const signIn = (password: string) => service.authenticate({ ...LOGIN, password }, {});
    /** An account opened by a school then, which could never be used. */
    const given = (password: string, overrides: Partial<FakeAccount> = {}) =>
      account(1, { passwordHash: bcrypt.hashSync(password, 4), ...overrides });

    it('opens nothing: ten thousand tries are enough to find it', async () => {
      prisma.user.findMany.mockResolvedValue([given(GIVEN)]);
      await expect(signIn(GIVEN)).rejects.toMatchObject(EXPIRED);

      const two = { firstName: 'Mohamed Ali' };
      prisma.user.findMany.mockResolvedValue([given('mohamedali1234', two)]);
      await expect(signIn('mohamedali1234')).rejects.toMatchObject(EXPIRED);
    });

    it('does not count as a wrong password', async () => {
      prisma.user.findMany.mockResolvedValue([given(GIVEN)]);

      await expect(signIn(GIVEN)).rejects.toMatchObject(EXPIRED);

      expect(prisma.auditLog.create).not.toHaveBeenCalled();
    });

    it.each<[string, Partial<FakeAccount>]>([
      ['chosen since by its owner', { passwordChangedAt: new Date() }],
      ['already in use before', { emailVerifiedAt: new Date() }],
      ['chosen by a director with their invitation', { role: UserRole.SCHOOL_ADMIN }],
    ])('still opens the account when it was %s', async (_case, overrides) => {
      const mine = given(GIVEN, overrides);
      prisma.user.findMany.mockResolvedValue([mine]);

      await expect(signIn(GIVEN)).resolves.toBe(mine);
    });

    it.each(['yasmine48213', 'yasmine-4821', 'k7mf-w3xa-9bte', 'autre4821'])(
      'leaves %s alone',
      async (password) => {
        const mine = given(password);
        prisma.user.findMany.mockResolvedValue([mine]);

        await expect(signIn(password)).resolves.toBe(mine);
      },
    );

    it('still opens another account of the same address', async () => {
      const other = given(GIVEN, { id: 'user-2', passwordChangedAt: new Date() });
      prisma.user.findMany.mockResolvedValue([given(GIVEN), other]);

      await expect(signIn(GIVEN)).resolves.toBe(other);
    });
  });

  it('lets people in when the attempts cannot be counted', async () => {
    const mine = account(1, { passwordHash: bcrypt.hashSync(PASSWORD, 4) });
    prisma.user.findMany.mockResolvedValueOnce([mine]);
    prisma.$queryRaw.mockRejectedValue(new Error('database unavailable'));

    await expect(service.authenticate(LOGIN, {})).resolves.toBe(mine);
  });

  it('tries a bounded number of accounts, the platform one then the most used first', async () => {
    const crowd = Array.from({ length: 8 }, (_, index) =>
      account(index, { lastLoginAt: new Date(2026, 0, 1 + index) }),
    );
    const platform = account(99, { tenantId: null, tenant: null });
    prisma.user.findMany.mockResolvedValueOnce([...crowd, platform]);

    await expect(service.authenticate(LOGIN, {})).rejects.toMatchObject({ status: 401 });

    expect(compare.mock.calls.map(([, hash]) => hash)).toEqual(
      [platform, crowd[7], crowd[6], crowd[5], crowd[4]].map((tried) => tried!.passwordHash),
    );
  });
});
