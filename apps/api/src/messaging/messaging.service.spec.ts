/* eslint-disable @typescript-eslint/no-explicit-any */
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { ConversationsService } from './conversations.service';
import { MessagingGateway } from './messaging.gateway';
import { MessagingService } from './messaging.service';

const tenantA = 'tenant_A';
const userA: AuthenticatedUser = {
  id: 'user_A',
  email: 'a@school.tn',
  tenantId: tenantA,
  role: UserRole.SCHOOL_ADMIN,
};
const userB = { id: 'user_B' };

function makePrismaMock() {
  return {
    user: { findFirst: vi.fn() },
    conversation: { update: vi.fn() },
    message: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  };
}

const conversation = {
  id: 'c_1',
  tenantId: tenantA,
  participants: [userA, userB].map(({ id }) => ({ user: { id, deletedAt: null } })),
};

describe('MessagingService', () => {
  let service: MessagingService;
  let prisma: ReturnType<typeof makePrismaMock>;
  let fanout: { fanoutMessage: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    prisma = makePrismaMock();
    fanout = { fanoutMessage: vi.fn().mockResolvedValue(undefined) };
    const module = await Test.createTestingModule({
      providers: [
        MessagingService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationFanoutService, useValue: fanout },
        { provide: MessagingGateway, useValue: { tell: vi.fn() } },
        { provide: ConversationsService, useValue: { findOrThrow: async () => conversation } },
        {
          provide: TenantContextService,
          useValue: {
            runDetached: (fn: () => unknown) => {
              void Promise.resolve().then(fn).catch(() => undefined);
            },
          },
        },
      ],
    }).compile();
    service = module.get(MessagingService);
  });

  it('sendMessage persists and bumps conversation updatedAt', async () => {
    prisma.user.findFirst.mockResolvedValueOnce({ id: userA.id, firstName: 'A', lastName: 'A' });
    prisma.message.create.mockResolvedValueOnce({
      id: 'm_1',
      conversationId: 'c_1',
      senderId: userA.id,
      body: 'Hello',
      createdAt: new Date(),
      readAt: null,
    });
    prisma.conversation.update.mockResolvedValueOnce({});
    const msg = await service.sendMessage({ conversationId: 'c_1', body: 'Hello' }, userA);
    expect(msg.body).toBe('Hello');
    expect(prisma.conversation.update).toHaveBeenCalledWith({
      where: { id: 'c_1' },
      data: { updatedAt: expect.any(Date) },
    });
  });

  it('listMessages returns ascending order and hasMore=false when under limit', async () => {
    const t = new Date('2026-05-26T17:00:00Z');
    prisma.message.findMany.mockResolvedValueOnce([
      { id: 'm3', conversationId: 'c_1', senderId: userA.id, body: 'c', createdAt: new Date(+t + 2), readAt: null },
      { id: 'm2', conversationId: 'c_1', senderId: userA.id, body: 'b', createdAt: new Date(+t + 1), readAt: null },
      { id: 'm1', conversationId: 'c_1', senderId: userA.id, body: 'a', createdAt: t, readAt: null },
    ]);
    const res = await service.listMessages('c_1', { limit: 50 }, userA);
    expect(res.hasMore).toBe(false);
    expect(res.items.map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
  });
});
