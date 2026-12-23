import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FamilyNoticesService } from '../attendance/classroom/family-notices.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { TenantContextService } from '../common/tenant/tenant-context.service';
import type { NotificationsService } from '../notifications/notifications.service';
import { JournalNoticesService } from './journal-notices.service';

/** Longer than the time between two families: the server is slow to write a notice. */
const SLOW_WRITE_MS = 1_000;

/** A school where Adam has one parent, and where each notice takes a while to be written. */
function setUp() {
  const written: string[] = [];
  const link = {
    parentUserId: 'father',
    studentId: 's1',
    student: { firstName: 'Adam', lastName: 'Trabelsi' },
  };
  const prisma = {
    parentStudent: { findMany: async () => [link] },
    notification: { findFirst: async () => written[0] ?? null },
  } as unknown as PrismaService;
  const context = { runDetached: (work: () => Promise<unknown>) => void work() };
  const notifications = {
    create: async (_: string, { title }: { title: string }) => {
      await new Promise((resolve) => setTimeout(resolve, SLOW_WRITE_MS));
      written.push(title);
    },
  };
  const service = new JournalNoticesService(
    prisma,
    new FamilyNoticesService(prisma, context as unknown as TenantContextService),
    notifications as unknown as NotificationsService,
  );
  return { service, written };
}

describe('JournalNoticesService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tells a parent once, even when two people write about the child at the same moment', async () => {
    const { service, written } = setUp();

    service.schedule('t1', '2026-10-14', ['s1']);
    service.schedule('t1', '2026-10-14', ['s1']);
    await vi.runAllTimersAsync();

    expect(written).toEqual(['Journal du jour : Adam Trabelsi']);
  });
});
