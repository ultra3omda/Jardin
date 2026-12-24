import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { UserRole, type Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { hashRefreshToken } from '../auth/utils/token.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { InviteTokensService } from './invite-tokens.service';

type PrismaMock = {
  inviteToken: {
    create: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
  };
  auditLog: { create: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

function buildPrismaMock(): PrismaMock {
  const mock: PrismaMock = {
    inviteToken: {
      create: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn((work: (tx: PrismaMock) => unknown) => work(mock)),
  };
  return mock;
}

const baseToken = {
  id: 'inv-1',
  tokenHash: '<set per test>',
  invitedEmail: null as string | null,
  intendedRole: UserRole.SCHOOL_ADMIN,
  createdById: 'super-1',
  consumedByUserId: null as string | null,
  expiresAt: new Date(Date.now() + 86_400_000),
  consumedAt: null as Date | null,
  createdAt: new Date(),
  tenantId: null as string | null,
  tenant: null as { name: string; deletedAt: Date | null } | null,
};

describe('InviteTokensService', () => {
  let service: InviteTokensService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = buildPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [
        InviteTokensService,
        AuditTrailService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: string, def?: unknown) => {
              const map: Record<string, unknown> = {
                webAppUrl: 'https://app.test.example',
              };
              return map[key] ?? def;
            }),
          },
        },
      ],
    }).compile();
    service = moduleRef.get(InviteTokensService);
  });

  describe('create', () => {
    it('persists hash + audit, returns plaintext URL once', async () => {
      const result = await service.create('super-1', {
        invitedEmail: 'New@User.com',
        intendedRole: UserRole.SCHOOL_ADMIN,
        expiresInDays: 7,
      });

      expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(result.url).toBe(`https://app.test.example/register?token=${result.token}`);
      expect(result.invitedEmail).toBe('new@user.com');
      expect(result.intendedRole).toBe(UserRole.SCHOOL_ADMIN);

      const createCall = prisma.inviteToken.create.mock.calls[0]?.[0];
      expect(createCall?.data?.tokenHash).toBe(hashRefreshToken(result.token));
      expect(createCall?.data?.invitedEmail).toBe('new@user.com');
      expect(createCall?.data?.createdById).toBe('super-1');

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'admin.invite_token.mint',
            tenantId: null,
            userId: 'super-1',
          }),
        }),
      );
    });

    it('defaults intendedRole to SCHOOL_ADMIN and expiresInDays to 7', async () => {
      const before = Date.now();
      const result = await service.create('super-1', {});
      expect(result.intendedRole).toBe(UserRole.SCHOOL_ADMIN);
      expect(result.invitedEmail).toBeNull();
      const expiresAt = new Date(result.expiresAt).getTime();
      const seven = 7 * 86_400_000;
      expect(expiresAt).toBeGreaterThanOrEqual(before + seven - 1_000);
      expect(expiresAt).toBeLessThanOrEqual(before + seven + 5_000);
    });
  });

  describe('validate', () => {
    const refusalOf = (plaintext: string, email: string): Promise<unknown> =>
      service.validate(plaintext, email).catch((err: BadRequestException) => err.getResponse());

    it.each([
      ['INVITE_TOKEN_UNKNOWN', null],
      ['INVITE_TOKEN_CONSUMED', { ...baseToken, consumedAt: new Date() }],
      ['INVITE_TOKEN_EXPIRED', { ...baseToken, expiresAt: new Date(Date.now() - 1_000) }],
      [
        'INVITE_TOKEN_EXPIRED',
        { ...baseToken, tenantId: 't1', tenant: { name: 'Fermée', deletedAt: new Date() } },
      ],
      ['INVITE_EMAIL_MISMATCH', { ...baseToken, invitedEmail: 'expected@test.example' }],
    ])('refuses with %s', async (code, row) => {
      prisma.inviteToken.findUnique.mockResolvedValueOnce(row);

      expect(await refusalOf('p', 'other@test.example')).toMatchObject({ code });
    });

    it('accepts case-insensitive email match', async () => {
      prisma.inviteToken.findUnique.mockResolvedValueOnce({
        ...baseToken,
        invitedEmail: 'pinned@test.example',
      });

      await expect(service.validate('p', 'PINNED@test.example')).resolves.toMatchObject({
        id: 'inv-1',
      });
      expect(prisma.inviteToken.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('consume', () => {
    const consume = (): Promise<void> =>
      service.consume(prisma as unknown as Prisma.TransactionClient, 'inv-1', 'user-1');

    it('uses up a link that nobody has used', async () => {
      await consume();

      expect(prisma.inviteToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', consumedAt: null, expiresAt: { gt: expect.any(Date) } },
        data: { consumedAt: expect.any(Date), consumedByUserId: 'user-1' },
      });
    });

    it('refuses the second of two answers to the same link', async () => {
      prisma.inviteToken.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(consume()).rejects.toMatchObject({
        response: { code: 'INVITE_TOKEN_CONSUMED' },
      });
    });
  });

  describe('revoke', () => {
    it('throws INVITE_TOKEN_NOT_FOUND for unknown id', async () => {
      prisma.inviteToken.findUnique.mockResolvedValueOnce(null);
      await expect(service.revoke('missing', 'super-1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses to revoke already-consumed tokens', async () => {
      prisma.inviteToken.findUnique.mockResolvedValueOnce({
        ...baseToken,
        consumedAt: new Date(),
      });
      prisma.inviteToken.updateMany.mockResolvedValueOnce({ count: 0 });
      const err = await service.revoke('inv-1', 'super-1').catch((e) => e);
      expect((err as BadRequestException).getResponse()).toMatchObject({
        code: 'INVITE_TOKEN_ALREADY_CONSUMED',
      });
    });

    it('sets expiresAt to now and writes audit', async () => {
      prisma.inviteToken.findUnique.mockResolvedValueOnce({ ...baseToken });
      await service.revoke('inv-1', 'super-1');
      const updateCall = prisma.inviteToken.updateMany.mock.calls[0]?.[0];
      expect(updateCall?.where).toEqual({ id: 'inv-1', consumedAt: null });
      expect(updateCall?.data?.expiresAt).toBeInstanceOf(Date);
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'admin.invite_token.revoke' }),
        }),
      );
    });
  });

  describe('list', () => {
    it('derives status pending/expired/consumed', async () => {
      const now = Date.now();
      prisma.inviteToken.findMany.mockResolvedValueOnce([
        { ...baseToken, id: 'pending', expiresAt: new Date(now + 1_000) },
        { ...baseToken, id: 'expired', expiresAt: new Date(now - 1_000) },
        { ...baseToken, id: 'consumed', consumedAt: new Date(), expiresAt: new Date(now + 1_000) },
      ]);
      const items = await service.list();
      expect(items.find((i) => i.id === 'pending')?.status).toBe('pending');
      expect(items.find((i) => i.id === 'expired')?.status).toBe('expired');
      expect(items.find((i) => i.id === 'consumed')?.status).toBe('consumed');
      expect(prisma.inviteToken.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { createdAt: 'desc' } }),
      );
    });

    it('applies the status filter', async () => {
      const now = Date.now();
      prisma.inviteToken.findMany.mockResolvedValueOnce([
        { ...baseToken, id: 'a', expiresAt: new Date(now + 1_000) },
        { ...baseToken, id: 'b', expiresAt: new Date(now - 1_000) },
      ]);
      const pending = await service.list('pending');
      expect(pending.map((i) => i.id)).toEqual(['a']);
    });
  });

  describe('create, for a school that exists', () => {
    it('names the school in the invitation and in its trace, and leads to its own address', async () => {
      const result = await service.create(
        'super-1',
        { invitedEmail: 'a@b.tn' },
        {},
        { tenantId: 't1', baseUrl: 'https://ecole.klasso.tn' },
      );

      expect(result.url.startsWith('https://ecole.klasso.tn/register?token=')).toBe(true);
      expect(prisma.inviteToken.create.mock.calls[0]?.[0].data.tenantId).toBe('t1');
      expect(prisma.auditLog.create.mock.calls[0]?.[0].data.metadata).toMatchObject({
        inviteTokenId: result.id,
        tenantId: 't1',
      });
    });
  });
});
