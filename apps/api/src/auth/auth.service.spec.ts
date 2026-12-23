import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Locale, TenantType, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { InviteTokensService } from '../admin/invite-tokens.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { AuthService } from './auth.service';
import { AccountSessionsService } from './core/account-sessions.service';
import { AuthTrailService } from './core/auth-trail.service';
import { LiveConnectionsService } from './core/live-connections.service';
import { RefusalReason, SessionRenewalService } from './core/session-renewal.service';
import { EmailVerificationService } from './email-verification.service';
import { CredentialsService } from './login/credentials.service';

type EmailVerificationMock = {
  mintAndSend: ReturnType<typeof vi.fn>;
  consume: ReturnType<typeof vi.fn>;
};

const VALID_INVITE_TOKEN = 'a-valid-token-string-at-least-20-chars';
const INVITE_ROW = {
  id: 'inv-1',
  tokenHash: 'hash',
  invitedEmail: null as string | null,
  intendedRole: UserRole.SCHOOL_ADMIN,
  createdById: 'super-1',
  consumedByUserId: null as string | null,
  expiresAt: new Date(Date.now() + 86_400_000),
  consumedAt: null as Date | null,
  createdAt: new Date(),
};

type InviteTokensMock = {
  validate: ReturnType<typeof vi.fn>;
  validateAndConsume: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  list: ReturnType<typeof vi.fn>;
  revoke: ReturnType<typeof vi.fn>;
};

type PrismaMock = {
  tenant: { findUnique: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };
  user: {
    findMany: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  refreshToken: {
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
  };
  auditLog: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

function buildPrismaMock(): PrismaMock {
  const mock: PrismaMock = {
    tenant: { findUnique: vi.fn(), create: vi.fn() },
    user: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      create: vi.fn(),
    },
    refreshToken: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn((work: (tx: PrismaMock) => unknown) => work(mock)),
  };
  return mock;
}

const baseUser = {
  id: 'user-1',
  tenantId: 'tenant-1',
  email: 'user@test.example',
  passwordHash: '', // filled per test
  firstName: 'Test',
  lastName: 'User',
  role: UserRole.SCHOOL_ADMIN,
  locale: Locale.fr,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  lastLoginAt: null,
  emailVerifiedAt: new Date(), // V1.5: default verified so login tests aren't blocked
  passwordChangedAt: null,
};

const baseTenant = {
  id: 'tenant-1',
  name: 'Demo',
  slug: 'demo',
  type: TenantType.KINDERGARTEN,
  locale: Locale.fr,
  timezone: 'Europe/Paris',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaMock;
  let inviteTokens: InviteTokensMock;
  let emailVerification: EmailVerificationMock;
  let credentials: { authenticate: ReturnType<typeof vi.fn> };
  let sessionRenewal: { renew: ReturnType<typeof vi.fn> };
  let closeSession: MockInstance<AccountSessionsService['close']>;

  beforeEach(async () => {
    prisma = buildPrismaMock();
    inviteTokens = {
      validate: vi.fn().mockResolvedValue({ ...INVITE_ROW }),
      validateAndConsume: vi.fn(),
      create: vi.fn(),
      list: vi.fn(),
      revoke: vi.fn(),
    };
    emailVerification = {
      mintAndSend: vi.fn().mockResolvedValue(undefined),
      consume: vi.fn(),
    };
    credentials = { authenticate: vi.fn() };
    sessionRenewal = { renew: vi.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        AccountSessionsService,
        AuthTrailService,
        LiveConnectionsService,
        TenantContextService,
        { provide: CredentialsService, useValue: credentials },
        { provide: SessionRenewalService, useValue: sessionRenewal },
        { provide: PrismaService, useValue: prisma },
        { provide: InviteTokensService, useValue: inviteTokens },
        { provide: EmailVerificationService, useValue: emailVerification },
        {
          provide: JwtService,
          useValue: {
            signAsync: vi.fn().mockResolvedValue('signed-access-token'),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: string, def?: unknown) => {
              const map: Record<string, unknown> = {
                bcryptRounds: 4, // fast for tests
                'jwt.accessSecret': 'a'.repeat(32),
                'jwt.accessExpiresIn': '15m',
                'jwt.refreshExpiresIn': '30d',
              };
              return map[key] ?? def;
            }),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
    closeSession = vi.spyOn(moduleRef.get(AccountSessionsService), 'close');
  });

  // ---------------------------------------------------------------------
  // login — which account a password opens is covered by credentials.service
  // and by login-protection.e2e
  // ---------------------------------------------------------------------
  describe('login', () => {
    const dto = { email: baseUser.email, password: 'whatever' };

    it('opens a session and remembers when', async () => {
      const user = { ...baseUser, passwordHash: 'checked', tenant: baseTenant };
      credentials.authenticate.mockResolvedValueOnce(user);

      const result = await service.login(dto, { ip: '127.0.0.1', userAgent: 'vitest' });

      expect(result.accessToken).toBe('signed-access-token');
      expect(result.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(result.user.id).toBe('user-1');
      expect(result.tenant?.slug).toBe('demo');
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'user-1', deletedAt: null, passwordHash: 'checked' },
        data: { lastLoginAt: expect.any(Date) },
      });
      expect(prisma.refreshToken.create).toHaveBeenCalledOnce();
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action: 'auth.login.success', userId: 'user-1' }),
      });
    });

    it('signs in a platform account, which has no school', async () => {
      const user = { ...baseUser, tenantId: null, role: UserRole.SUPER_ADMIN, tenant: null };
      credentials.authenticate.mockResolvedValueOnce(user);

      const result = await service.login(dto, {});

      expect(result.user.role).toBe(UserRole.SUPER_ADMIN);
      expect(result.tenant).toBeNull();
      expect(prisma.refreshToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenantId: null, userId: 'user-1' }),
        }),
      );
    });

    it('opens nothing for people who registered but did not confirm their address', async () => {
      const user = { ...baseUser, emailVerifiedAt: null, tenant: baseTenant };
      credentials.authenticate.mockResolvedValueOnce(user);

      const err = await service.login(dto, {}).catch((e) => e);

      expect(err).toBeInstanceOf(ForbiddenException);
      expect((err as ForbiddenException).getResponse()).toMatchObject({
        code: 'EMAIL_NOT_VERIFIED',
      });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action: 'auth.login.blocked.email_unverified' }),
      });
    });

    it('opens nothing when the account changed while the password was checked', async () => {
      credentials.authenticate.mockResolvedValueOnce({ ...baseUser, tenant: baseTenant });
      prisma.user.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(service.login(dto, {})).rejects.toBeInstanceOf(UnauthorizedException);

      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------
  // refresh — which tokens are accepted is covered by session-rotation.e2e
  // ---------------------------------------------------------------------
  describe('refresh', () => {
    const owner = { ...baseUser, tenant: baseTenant };
    const token = { id: 'rt1', userId: 'user-1', tenantId: 'tenant-1' };

    it.each([
      { refused: RefusalReason.SessionClosed, action: 'auth.refresh.revoked_token' },
      { refused: RefusalReason.AccountClosed, action: 'auth.refresh.account_closed' },
      { refused: RefusalReason.Stolen, action: 'auth.token_reuse_detected' },
    ])('answers 401 and leaves a trace when refused: $refused', async ({ refused, action }) => {
      sessionRenewal.renew.mockResolvedValueOnce({ refused, token });

      await expect(service.refresh('refused', {})).rejects.toBeInstanceOf(UnauthorizedException);

      expect(prisma.auditLog.create).toHaveBeenCalledOnce();
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action, userId: 'user-1', tenantId: 'tenant-1' }),
      });
    });

    it.each([RefusalReason.Unknown, RefusalReason.Expired])(
      'answers 401 without a trace when the token is %s',
      async (refused) => {
        sessionRenewal.renew.mockResolvedValueOnce({ refused });

        await expect(service.refresh('refused', {})).rejects.toBeInstanceOf(UnauthorizedException);

        expect(prisma.auditLog.create).not.toHaveBeenCalled();
      },
    );

    it('hands out the next token with a new access token', async () => {
      sessionRenewal.renew.mockResolvedValueOnce({
        owner,
        refreshToken: 'next-token',
        isWithinGrace: false,
        presentedTokenId: 'rt1',
      });

      const result = await service.refresh('current', {});

      expect(result).toMatchObject({
        accessToken: 'signed-access-token',
        refreshToken: 'next-token',
        user: { id: 'user-1' },
        tenant: { slug: 'demo' },
      });
    });
  });

  // ---------------------------------------------------------------------
  // logout
  // ---------------------------------------------------------------------
  describe('logout', () => {
    const stored = { id: 'rt1', userId: 'user-1', tenantId: 'tenant-1' };

    it('closes the session the token belongs to, and leaves a trace', async () => {
      prisma.refreshToken.findUnique.mockResolvedValueOnce(stored);
      closeSession.mockResolvedValueOnce(true);

      await service.logout('whatever', {});

      expect(closeSession).toHaveBeenCalledWith(stored);
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action: 'auth.logout', userId: 'user-1' }),
      });
    });

    it('silently succeeds when the session was closed already', async () => {
      prisma.refreshToken.findUnique.mockResolvedValueOnce(stored);
      closeSession.mockResolvedValueOnce(false);

      await expect(service.logout('whatever', {})).resolves.toBeUndefined();
      expect(prisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('silently succeeds when the token is unknown', async () => {
      prisma.refreshToken.findUnique.mockResolvedValueOnce(null);

      await expect(service.logout('unknown', {})).resolves.toBeUndefined();
      expect(closeSession).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------
  // me
  // ---------------------------------------------------------------------
  describe('me', () => {
    it('returns the user and tenant', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, tenant: baseTenant });
      const result = await service.me('user-1');
      expect(result.user.id).toBe('user-1');
      expect(result.tenant?.slug).toBe('demo');
    });

    it('throws 401 when the user is gone', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);
      await expect(service.me('user-1')).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  // ---------------------------------------------------------------------
  // register
  // ---------------------------------------------------------------------
  describe('register', () => {
    it('rejects when slug is taken (before invite validation)', async () => {
      prisma.tenant.findUnique.mockResolvedValueOnce({ ...baseTenant });
      await expect(
        service.register(
          {
            inviteToken: VALID_INVITE_TOKEN,
            tenant: { name: 'X', slug: 'demo', type: TenantType.KINDERGARTEN },
            admin: {
              email: 'a@b.test',
              firstName: 'A',
              lastName: 'B',
              password: 'pwdpwdpwdpwd',
            },
          },
          {},
        ),
      ).rejects.toMatchObject({ response: { code: 'TENANT_SLUG_TAKEN' } });
      expect(inviteTokens.validate).not.toHaveBeenCalled();
    });

    it('propagates INVITE_TOKEN_UNKNOWN from the invite-tokens service', async () => {
      prisma.tenant.findUnique.mockResolvedValueOnce(null);
      inviteTokens.validate.mockRejectedValueOnce(
        new BadRequestException({ code: 'INVITE_TOKEN_UNKNOWN' }),
      );

      const err = await service
        .register(
          {
            inviteToken: VALID_INVITE_TOKEN,
            tenant: { name: 'X', slug: 'new', type: TenantType.KINDERGARTEN },
            admin: {
              email: 'a@b.test',
              firstName: 'A',
              lastName: 'B',
              password: 'pwdpwdpwdpwd',
            },
          },
          {},
        )
        .catch((e) => e);

      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as BadRequestException).getResponse()).toMatchObject({
        code: 'INVITE_TOKEN_UNKNOWN',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects invites whose intendedRole is not SCHOOL_ADMIN', async () => {
      prisma.tenant.findUnique.mockResolvedValueOnce(null);
      inviteTokens.validate.mockResolvedValueOnce({
        ...INVITE_ROW,
        intendedRole: UserRole.TEACHER,
      });

      const err = await service
        .register(
          {
            inviteToken: VALID_INVITE_TOKEN,
            tenant: { name: 'X', slug: 'new', type: TenantType.KINDERGARTEN },
            admin: {
              email: 'a@b.test',
              firstName: 'A',
              lastName: 'B',
              password: 'pwdpwdpwdpwd',
            },
          },
          {},
        )
        .catch((e) => e);

      expect((err as BadRequestException).getResponse()).toMatchObject({
        code: 'INVITE_ROLE_NOT_SUPPORTED_FOR_REGISTER',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates tenant + admin + consumes invite in a single tx and issues tokens (open invite → unverified + email sent)', async () => {
      prisma.tenant.findUnique.mockResolvedValueOnce(null);
      const consumeInvite = vi.fn().mockResolvedValue({ count: 1 });
      const txUserCreate = vi
        .fn()
        .mockResolvedValue({ ...baseUser, id: 'user-2', tenantId: 'tenant-2', emailVerifiedAt: null });
      prisma.$transaction.mockImplementationOnce(async (cb) => {
        const tx = {
          tenant: { create: vi.fn().mockResolvedValue({ ...baseTenant, slug: 'new', id: 'tenant-2' }) },
          user: { create: txUserCreate },
          inviteToken: { updateMany: consumeInvite },
        };
        return cb(tx);
      });
      prisma.refreshToken.create.mockResolvedValueOnce({});

      const result = await service.register(
        {
          inviteToken: VALID_INVITE_TOKEN,
          tenant: { name: 'New School', slug: 'new', type: TenantType.PRIMARY_SCHOOL },
          admin: {
            email: 'Founder@New.School',
            firstName: 'Found',
            lastName: 'Er',
            password: 'pwdpwdpwdpwd',
          },
        },
        {},
      );

      expect(result.tenant?.slug).toBe('new');
      expect(result.user.id).toBe('user-2');
      expect(result.accessToken).toBe('signed-access-token');
      expect(inviteTokens.validate).toHaveBeenCalledWith(VALID_INVITE_TOKEN, 'founder@new.school');
      expect(consumeInvite).toHaveBeenCalledWith({
        where: { id: 'inv-1', consumedAt: null, expiresAt: { gt: expect.any(Date) } },
        data: {
          consumedByUserId: txUserCreate.mock.calls[0]![0].data.id,
          consumedAt: expect.any(Date),
        },
      });
      // Open invite (no invitedEmail) → email stays UNVERIFIED and the
      // verification email IS sent so the invitee can later confirm.
      expect(txUserCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ emailVerifiedAt: null }),
      });
      expect(emailVerification.mintAndSend).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'user-2' }),
        expect.any(Object),
      );
    });

    it('auto-verifies the admin and skips the verification email when the invite is email-bound', async () => {
      prisma.tenant.findUnique.mockResolvedValueOnce(null);
      // Email-bound invite: validate() returns a row whose invitedEmail matches
      // the (normalized) admin email — the super-admin already vetted it.
      inviteTokens.validate.mockResolvedValueOnce({
        ...INVITE_ROW,
        invitedEmail: 'founder@new.school',
      });
      const txUserCreate = vi
        .fn()
        .mockResolvedValue({ ...baseUser, id: 'user-3', tenantId: 'tenant-3', emailVerifiedAt: new Date() });
      prisma.$transaction.mockImplementationOnce(async (cb) => {
        const tx = {
          tenant: { create: vi.fn().mockResolvedValue({ ...baseTenant, slug: 'bound', id: 'tenant-3' }) },
          user: { create: txUserCreate },
          inviteToken: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        };
        return cb(tx);
      });
      prisma.refreshToken.create.mockResolvedValueOnce({});

      const result = await service.register(
        {
          inviteToken: VALID_INVITE_TOKEN,
          tenant: { name: 'Bound School', slug: 'bound', type: TenantType.PRIMARY_SCHOOL },
          admin: {
            email: 'Founder@New.School',
            firstName: 'Found',
            lastName: 'Er',
            password: 'pwdpwdpwdpwd',
          },
        },
        {},
      );

      expect(result.user.id).toBe('user-3');
      // Email-bound invite → user persisted as ALREADY verified...
      expect(txUserCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ emailVerifiedAt: expect.any(Date) }),
      });
      // ...and NO verification email is sent (the address is already trusted).
      expect(emailVerification.mintAndSend).not.toHaveBeenCalled();
    });
  });
});
