import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Locale, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LeaverAppointments } from '../appointments/leaver-appointments.service';
import { AccountSessionsService } from '../auth/core/account-sessions.service';
import { AuthTrailService } from '../auth/core/auth-trail.service';
import { LiveConnectionsService } from '../auth/core/live-connections.service';
import { PasswordLinksService } from '../auth/core/password-links.service';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { HrNotices } from '../hr/hr-notices.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { OwnAccountService } from './own-account.service';

// Closing an account is covered by test/own-account-removal.e2e-spec.ts: what
// matters there is what the database lets two people do at the same moment.

const baseUser = {
  id: 'user-1',
  tenantId: 'tenant-1',
  email: 'user@school.test',
  passwordHash: '', // set per-test via bcrypt.hash
  firstName: 'Alice',
  lastName: 'Dupont',
  role: UserRole.SCHOOL_ADMIN,
  locale: Locale.fr,
  deletedAt: null,
};

const META = { ip: '127.0.0.1', userAgent: 'vitest' };

function buildPrismaMock() {
  return {
    user: { findFirst: vi.fn() },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn(),
  };
}

describe('OwnAccountService', () => {
  let service: OwnAccountService;
  let prisma: ReturnType<typeof buildPrismaMock>;

  beforeEach(async () => {
    prisma = buildPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [
        OwnAccountService,
        AccountSessionsService,
        AuditTrailService,
        AuthTrailService,
        LiveConnectionsService,
        PasswordLinksService,
        TenantContextService,
        // How they are cancelled is in test/appointment-departures.e2e-spec.ts.
        // Who is told is in test/employee-departure.e2e-spec.ts.
        { provide: HrNotices, useValue: { tellDirection: vi.fn() } },
        { provide: LeaverAppointments, useValue: { cancelAll: vi.fn(), tell: vi.fn() } },
        { provide: PrismaService, useValue: prisma },
        {
          provide: ConfigService,
          // Fewer bcrypt rounds: these tests need a valid hash, not a slow one.
          useValue: {
            get: (key: string, fallback?: unknown) => (key === 'bcryptRounds' ? 4 : fallback),
          },
        },
      ],
    }).compile();
    service = moduleRef.get(OwnAccountService);
  });

  describe('changePassword', () => {
    it('hashes the new password, revokes all sessions and ends the reset links in a single transaction', async () => {
      const passwordHash = await bcrypt.hash('OldPass#1234', 4);
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, passwordHash });

      const txUserUpdate = vi.fn().mockResolvedValue({});
      const closeSessions = vi.fn().mockResolvedValue(2);
      const txLinksUpdate = vi.fn().mockResolvedValue({ count: 1 });
      prisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<void>) =>
        cb({
          $queryRaw: vi.fn(),
          $executeRaw: closeSessions,
          user: { update: txUserUpdate },
          passwordResetToken: { updateMany: txLinksUpdate },
          auditLog: prisma.auditLog,
        }),
      );

      await service.changePassword(
        'user-1',
        { currentPassword: 'OldPass#1234', newPassword: 'NewSecurePass!9876' },
        META,
      );

      expect(txUserUpdate).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: expect.objectContaining({
          passwordHash: expect.any(String),
          passwordChangedAt: expect.any(Date),
        }),
      });
      expect(closeSessions).toHaveBeenCalledWith(
        expect.arrayContaining([expect.stringContaining('UPDATE "refresh_tokens"')]),
        expect.any(Date),
        'user-1',
      );
      expect(txLinksUpdate).toHaveBeenCalledWith({
        where: { userId: 'user-1', consumedAt: null },
        data: { consumedAt: expect.any(Date) },
      });
    });

    it('stores a valid bcrypt hash — not the plaintext — for the new password', async () => {
      const passwordHash = await bcrypt.hash('OldPass#1234', 4);
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, passwordHash });

      let capturedHash: string | null = null;
      prisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<void>) =>
        cb({
          $queryRaw: vi.fn(),
          $executeRaw: vi.fn(),
          user: {
            update: vi.fn().mockImplementation(({ data }: { data: { passwordHash?: string } }) => {
              capturedHash ??= data.passwordHash ?? null;
              return Promise.resolve({});
            }),
          },
          passwordResetToken: { updateMany: vi.fn() },
          auditLog: prisma.auditLog,
        }),
      );

      await service.changePassword(
        'user-1',
        { currentPassword: 'OldPass#1234', newPassword: 'BrandNewPass!9876' },
        META,
      );

      expect(capturedHash).not.toBeNull();
      expect(capturedHash).not.toBe('BrandNewPass!9876');
      const matches = await bcrypt.compare('BrandNewPass!9876', capturedHash!);
      expect(matches).toBe(true);
    });

    it('throws UnauthorizedException with CURRENT_PASSWORD_INVALID on wrong current password', async () => {
      const passwordHash = await bcrypt.hash('RealPassword#123', 4);
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, passwordHash });

      const dto: ChangePasswordDto = {
        currentPassword: 'WrongPassword#000',
        newPassword: 'SomethingNew#9999',
      };

      const err = await service.changePassword('user-1', dto, META).catch((e) => e);

      expect(err).toBeInstanceOf(UnauthorizedException);
      expect((err as UnauthorizedException).getResponse()).toMatchObject({
        code: 'CURRENT_PASSWORD_INVALID',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('writes a failure audit log when current password is wrong', async () => {
      const passwordHash = await bcrypt.hash('RealPassword#123', 4);
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, passwordHash });

      await service
        .changePassword(
          'user-1',
          { currentPassword: 'Wrong#0000000', newPassword: 'SomethingNew#9999' },
          META,
        )
        .catch(() => {});

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'users.password_refused' }),
        }),
      );
    });

    it('throws BadRequestException with NEW_PASSWORD_SAME_AS_CURRENT when new equals current', async () => {
      const samePassword = 'SamePassword#1234';
      const passwordHash = await bcrypt.hash(samePassword, 4);
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, passwordHash });

      const err = await service
        .changePassword(
          'user-1',
          { currentPassword: samePassword, newPassword: samePassword },
          META,
        )
        .catch((e) => e);

      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as BadRequestException).getResponse()).toMatchObject({
        code: 'NEW_PASSWORD_SAME_AS_CURRENT',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.changePassword(
          'user-1',
          { currentPassword: 'Any#00000000', newPassword: 'Other#00000000' },
          META,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('writes a success audit log after a successful change', async () => {
      const passwordHash = await bcrypt.hash('OldPass#1234', 4);
      prisma.user.findFirst.mockResolvedValueOnce({ ...baseUser, passwordHash });
      prisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<void>) =>
        cb({
          $queryRaw: vi.fn(),
          $executeRaw: vi.fn(),
          user: { update: vi.fn().mockResolvedValue({}) },
          passwordResetToken: { updateMany: vi.fn() },
          auditLog: prisma.auditLog,
        }),
      );

      await service.changePassword(
        'user-1',
        { currentPassword: 'OldPass#1234', newPassword: 'NewSecure#9876' },
        META,
      );

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'users.password_changed' }),
        }),
      );
    });
  });
});
