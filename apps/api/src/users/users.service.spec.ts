import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Locale, TenantType, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AccountSessionsService } from '../auth/core/account-sessions.service';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { PushTokensService } from '../common/push/push-tokens.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { SessionsService } from './sessions.service';
import { UsersService } from './users.service';

// ---------------------------------------------------------------------------
// Mock types
// ---------------------------------------------------------------------------

type PrismaMock = {
  user: {
    findFirst: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  refreshToken: {
    findFirst: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
  };
  auditLog: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

function buildPrismaMock(): PrismaMock {
  return {
    user: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    refreshToken: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn(),
  };
}

// ---------------------------------------------------------------------------
// Shared fixtures (synthetic data only)
// ---------------------------------------------------------------------------

const baseTenant = {
  id: 'tenant-1',
  name: 'Demo School',
  slug: 'demo',
  type: TenantType.KINDERGARTEN,
  locale: Locale.fr,
  timezone: 'Europe/Paris',
  brand: null,
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
  updatedAt: new Date('2024-01-01T00:00:00.000Z'),
  deletedAt: null,
};

const baseUser = {
  id: 'user-1',
  tenantId: 'tenant-1',
  email: 'user@school.test',
  passwordHash: '',
  firstName: 'Alice',
  lastName: 'Dupont',
  role: UserRole.SCHOOL_ADMIN,
  locale: Locale.fr,
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
  updatedAt: new Date('2024-01-01T00:00:00.000Z'),
  deletedAt: null,
  lastLoginAt: null,
  emailVerifiedAt: new Date('2024-01-01T00:00:00.000Z'),
  passwordChangedAt: null,
};

const META = { ip: '127.0.0.1', userAgent: 'vitest' };

// ---------------------------------------------------------------------------
// UsersService
// ---------------------------------------------------------------------------

describe('UsersService', () => {
  let service: UsersService;
  let prisma: PrismaMock;
  let assignPhone: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    prisma = buildPrismaMock();
    assignPhone = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PushTokensService, useValue: { assign: assignPhone } },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  // -------------------------------------------------------------------------
  // findMe
  // -------------------------------------------------------------------------
  describe('findMe', () => {
    it('returns user and tenant when user exists', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, tenant: baseTenant });

      const result = await service.findMe('user-1');

      expect(result.user.id).toBe('user-1');
      expect(result.user.email).toBe('user@school.test');
      expect(result.tenant?.slug).toBe('demo');
    });

    it('excludes the nested tenant from the user object (destructured away)', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, tenant: baseTenant });

      const result = await service.findMe('user-1');

      expect((result as { user: Record<string, unknown> }).user['tenant']).toBeUndefined();
    });

    it('filters by deletedAt: null so soft-deleted users are not found', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(service.findMe('user-1')).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.user.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ deletedAt: null }),
        }),
      );
    });

    it('returns null tenant for a super_admin (no school attached)', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({
        ...baseUser,
        tenantId: null,
        role: UserRole.SUPER_ADMIN,
        tenant: null,
      });

      const result = await service.findMe('super-1');

      expect(result.tenant).toBeNull();
    });

    it('throws NotFoundException when the user id does not exist', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(service.findMe('nonexistent')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // -------------------------------------------------------------------------
  // updateProfile
  // -------------------------------------------------------------------------
  describe('updateProfile', () => {
    it('updates firstName and lastName, trimming surrounding whitespace', async () => {
      const updatedUser = { ...baseUser, firstName: 'Bob', lastName: 'Martin' };
      prisma.user.findFirst.mockResolvedValueOnce(baseUser);
      prisma.user.update.mockResolvedValueOnce(updatedUser);

      const dto: UpdateProfileDto = { firstName: '  Bob  ', lastName: '  Martin  ' };
      const result = await service.updateProfile('user-1', dto, META);

      expect(result.firstName).toBe('Bob');
      expect(result.lastName).toBe('Martin');
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { firstName: 'Bob', lastName: 'Martin' },
      });
    });

    it('updates locale when only locale is provided', async () => {
      const updatedUser = { ...baseUser, locale: Locale.en };
      prisma.user.findFirst.mockResolvedValueOnce(baseUser);
      prisma.user.update.mockResolvedValueOnce(updatedUser);

      const dto: UpdateProfileDto = { locale: Locale.en };
      const result = await service.updateProfile('user-1', dto, META);

      expect(result.locale).toBe(Locale.en);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { locale: Locale.en },
      });
    });

    it('omits undefined fields from the update payload', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(baseUser);
      prisma.user.update.mockResolvedValueOnce({ ...baseUser, firstName: 'Charlie' });

      await service.updateProfile('user-1', { firstName: 'Charlie' }, META);

      const updateCall = prisma.user.update.mock.calls[0][0] as { data: Record<string, unknown> };
      expect(updateCall.data).not.toHaveProperty('lastName');
      expect(updateCall.data).not.toHaveProperty('locale');
    });

    it('leaves a trace of what really changed, with both values', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(baseUser);
      prisma.user.update.mockResolvedValueOnce({ ...baseUser, lastName: 'Martin' });

      await service.updateProfile(
        'user-1',
        { firstName: baseUser.firstName, lastName: 'Martin', locale: baseUser.locale },
        META,
      );

      expect(prisma.auditLog.create.mock.calls.at(-1)?.[0].data.metadata).toEqual({
        fields: ['lastName'],
        values: { lastName: { from: baseUser.lastName, to: 'Martin' } },
      });
    });

    it('throws NotFoundException for a non-existent or soft-deleted user', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.updateProfile('user-1', { firstName: 'X' }, META),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('writes an audit log entry after a successful update', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(baseUser);
      prisma.user.update.mockResolvedValueOnce(baseUser);

      await service.updateProfile('user-1', { firstName: 'Alice' }, META);

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'users.profile_updated' }),
        }),
      );
    });
  });

  // -------------------------------------------------------------------------
  // V10 — push token (setPushToken / clearPushToken)
  // -------------------------------------------------------------------------
  describe('setPushToken', () => {
    it('gives the phone to an existing user', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });

      await service.setPushToken('user-1', 'ExponentPushToken[abc]');

      expect(assignPhone).toHaveBeenCalledWith('user-1', 'ExponentPushToken[abc]');
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(service.setPushToken('ghost', 'ExponentPushToken[abc]')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(assignPhone).not.toHaveBeenCalled();
    });
  });

  describe('clearPushToken', () => {
    it('nulls the Expo token for an existing user', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });
      prisma.user.update.mockResolvedValueOnce({});

      await service.clearPushToken('user-1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { expoPushToken: null },
      });
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(service.clearPushToken('ghost')).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // V10 — notification preferences (get / update)
  // -------------------------------------------------------------------------
  describe('getNotificationPreferences', () => {
    it('reports pushRegistered true when a token is present', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({
        pushEnabled: true,
        emailNotificationsEnabled: false,
        expoPushToken: 'ExponentPushToken[abc]',
      });

      const result = await service.getNotificationPreferences('user-1');

      expect(result).toEqual({
        pushEnabled: true,
        emailNotificationsEnabled: false,
        pushRegistered: true,
      });
    });

    it('reports pushRegistered false when no token is stored', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({
        pushEnabled: false,
        emailNotificationsEnabled: true,
        expoPushToken: null,
      });

      const result = await service.getNotificationPreferences('user-1');

      expect(result.pushRegistered).toBe(false);
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(service.getNotificationPreferences('ghost')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('updateNotificationPreferences', () => {
    it('updates only the provided flags and returns the fresh preferences', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });
      prisma.user.update.mockResolvedValueOnce({
        pushEnabled: false,
        emailNotificationsEnabled: true,
        expoPushToken: 'ExponentPushToken[abc]',
      });

      const result = await service.updateNotificationPreferences('user-1', { pushEnabled: false });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: { pushEnabled: false },
        }),
      );
      expect(result).toEqual({
        pushEnabled: false,
        emailNotificationsEnabled: true,
        pushRegistered: true,
      });
    });

    it('omits undefined flags from the update payload', async () => {
      prisma.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });
      prisma.user.update.mockResolvedValueOnce({
        pushEnabled: true,
        emailNotificationsEnabled: false,
        expoPushToken: null,
      });

      await service.updateNotificationPreferences('user-1', { emailNotificationsEnabled: false });

      const call = prisma.user.update.mock.calls[0][0] as { data: Record<string, unknown> };
      expect(call.data).toEqual({ emailNotificationsEnabled: false });
      expect(call.data).not.toHaveProperty('pushEnabled');
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.updateNotificationPreferences('ghost', { pushEnabled: true }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
// SessionsService
// ---------------------------------------------------------------------------

describe('SessionsService', () => {
  const OWNER = { id: 'user-1', tenantId: 'school-1' };
  let service: SessionsService;
  let prisma: PrismaMock;
  let close: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    prisma = buildPrismaMock();
    close = vi.fn(async (_token: unknown, trace: (tx: PrismaMock) => Promise<void>) => {
      await trace(prisma);
      return true;
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        SessionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AccountSessionsService, useValue: { close } },
        { provide: DemoSchoolsService, useValue: { isDemo: () => Promise.resolve(false) } },
        AuditTrailService,
      ],
    }).compile();

    service = moduleRef.get(SessionsService);
  });

  // -------------------------------------------------------------------------
  // list
  // -------------------------------------------------------------------------
  describe('list', () => {
    it('returns active sessions mapped to SessionListItem shape (no token hash)', async () => {
      const future = new Date(Date.now() + 86_400_000);
      prisma.refreshToken.findMany.mockResolvedValueOnce([
        {
          id: 'rt-1',
          ip: '10.0.0.1',
          userAgent: 'Mozilla/5.0',
          createdAt: new Date('2024-06-01T12:00:00.000Z'),
          expiresAt: future,
        },
      ]);

      const result = await service.list(OWNER, META);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('rt-1');
      expect(result[0].ip).toBe('10.0.0.1');
      expect(typeof result[0].createdAt).toBe('string');
      expect(typeof result[0].expiresAt).toBe('string');
      // Ensure raw token hash is never exposed
      expect(result[0]).not.toHaveProperty('tokenHash');
      expect(result[0]).not.toHaveProperty('revokedAt');
    });

    it('queries only non-revoked, non-expired sessions', async () => {
      prisma.refreshToken.findMany.mockResolvedValueOnce([]);

      await service.list(OWNER, META);

      expect(prisma.refreshToken.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
            revokedAt: null,
            expiresAt: expect.objectContaining({ gt: expect.any(Date) }),
          }),
        }),
      );
    });

    it('orders sessions newest first', async () => {
      prisma.refreshToken.findMany.mockResolvedValueOnce([]);

      await service.list(OWNER, META);

      expect(prisma.refreshToken.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { createdAt: 'desc' } }),
      );
    });

    it('returns an empty array when no active sessions exist', async () => {
      prisma.refreshToken.findMany.mockResolvedValueOnce([]);

      const result = await service.list(OWNER, META);

      expect(result).toEqual([]);
    });

    it('handles null ip and userAgent gracefully', async () => {
      const future = new Date(Date.now() + 86_400_000);
      prisma.refreshToken.findMany.mockResolvedValueOnce([
        { id: 'rt-2', ip: null, userAgent: null, createdAt: new Date(), expiresAt: future },
      ]);

      const result = await service.list(OWNER, META);

      expect(result[0].ip).toBeNull();
      expect(result[0].userAgent).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // revoke
  // -------------------------------------------------------------------------
  describe('revoke', () => {
    it('closes the session, looked up among those of its owner only', async () => {
      const listed = { id: 'rt-abc', userId: 'user-1' };
      prisma.refreshToken.findFirst.mockResolvedValueOnce(listed);

      await service.revoke(OWNER, 'rt-abc', META);

      expect(prisma.refreshToken.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rt-abc', userId: 'user-1' } }),
      );
      expect(close).toHaveBeenCalledWith(listed, expect.any(Function));
    });

    it('answers SESSION_NOT_FOUND_OR_ALREADY_REVOKED when the session was closed already', async () => {
      prisma.refreshToken.findFirst.mockResolvedValueOnce({ id: 'rt-abc', userId: 'user-1' });
      close.mockResolvedValueOnce(false);

      const err = await service.revoke(OWNER, 'rt-abc', META).catch((e) => e);

      expect(err).toBeInstanceOf(NotFoundException);
      expect((err as NotFoundException).getResponse()).toMatchObject({
        code: 'SESSION_NOT_FOUND_OR_ALREADY_REVOKED',
      });
    });

    it("cannot close another user's session (userId scoping ensures isolation)", async () => {
      // user-2 attempts to revoke a session that belongs to user-1: not found
      prisma.refreshToken.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.revoke({ ...OWNER, id: 'user-2' }, 'rt-owned-by-user-1', META),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(close).not.toHaveBeenCalled();
    });

    it('writes an audit log with sessionId in metadata', async () => {
      prisma.refreshToken.findFirst.mockResolvedValueOnce({ id: 'rt-xyz', userId: 'user-1' });

      await service.revoke(OWNER, 'rt-xyz', META);

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'users.session_revoked',
            tenantId: OWNER.tenantId,
            metadata: expect.objectContaining({ sessionId: 'rt-xyz' }),
          }),
        }),
      );
    });
  });
});
