import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../common/prisma/prisma.service';
import type { TenantContextService } from '../../common/tenant/tenant-context.service';
import { FamilyNoticesService, type Family } from './family-notices.service';

function setUp(links: { parentUserId: string; studentId: string }[]) {
  const findMany = vi.fn().mockResolvedValue(
    links.map((link) => ({
      ...link,
      student: { firstName: 'Lina', lastName: `de ${link.studentId}` },
    })),
  );
  const detached: Promise<unknown>[] = [];
  const service = new FamilyNoticesService(
    { parentStudent: { findMany } } as unknown as PrismaService,
    {
      runDetached: (work: () => Promise<unknown>) => void detached.push(work()),
    } as unknown as TenantContextService,
  );
  return { service, findMany, detached };
}

describe('FamilyNoticesService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tells every parent of every pupil, with the name of the child', async () => {
    const { service } = setUp([
      { parentUserId: 'mother', studentId: 's1' },
      { parentUserId: 'father', studentId: 's1' },
      { parentUserId: 'mother', studentId: 's2' },
    ]);
    const told: Family[] = [];

    service.schedule('t1', ['s1', 's2'], async (family) => void told.push(family));
    await vi.runAllTimersAsync();

    expect(told).toEqual([
      { parentUserId: 'mother', studentId: 's1', studentName: 'Lina de s1' },
      { parentUserId: 'father', studentId: 's1', studentName: 'Lina de s1' },
      { parentUserId: 'mother', studentId: 's2', studentName: 'Lina de s2' },
    ]);
  });

  it('starts nothing when no pupil is concerned', () => {
    const { service, detached } = setUp([]);

    service.schedule('t1', [], vi.fn());

    expect(detached).toEqual([]);
  });

  it('never exceeds five families per second, even when two classes are saved at once', async () => {
    const links = Array.from({ length: 6 }, (_, i) => ({ parentUserId: `p${i}`, studentId: 's1' }));
    const { service } = setUp(links);
    const tell = vi.fn().mockResolvedValue(undefined);

    service.schedule('t1', ['s1'], tell);
    service.schedule('t1', ['s2'], tell);
    await vi.advanceTimersByTimeAsync(999);
    expect(tell.mock.calls.length).toBeLessThanOrEqual(5);

    await vi.runAllTimersAsync();
    expect(tell).toHaveBeenCalledTimes(12);
  });

  it('goes on with the others when one family cannot be told', async () => {
    const { service } = setUp([
      { parentUserId: 'p1', studentId: 's1' },
      { parentUserId: 'p2', studentId: 's1' },
    ]);
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const tell = vi
      .fn()
      .mockRejectedValueOnce(new Error('Invalid title: Absence de Lina'))
      .mockResolvedValue(undefined);

    service.schedule('t1', ['s1'], tell);
    await vi.runAllTimersAsync();

    expect(tell).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledWith('Notice failed for userId=p1: Error');
  });

  it('goes on with the others when one family takes too long', async () => {
    const { service } = setUp([
      { parentUserId: 'p1', studentId: 's1' },
      { parentUserId: 'p2', studentId: 's1' },
    ]);
    const neverEnds = new Promise(() => undefined);
    const tell = vi.fn().mockReturnValueOnce(neverEnds).mockResolvedValue(undefined);

    service.schedule('t1', ['s1'], tell);
    await vi.runAllTimersAsync();

    expect(tell).toHaveBeenCalledTimes(2);
  });

  it('keeps the order inside a queue, without making the rest of the school wait', async () => {
    const { service } = setUp([
      { parentUserId: 'mother', studentId: 's1' },
      { parentUserId: 'father', studentId: 's1' },
    ]);
    const told: string[] = [];
    const say =
      (what: string) =>
      async ({ parentUserId }: Family) =>
        void told.push(`${parentUserId}: ${what}`);

    service.schedule('t1', ['s1'], say('absent'), 'attendance');
    service.schedule('t1', ['s1'], say('present'), 'attendance');
    service.schedule('t1', ['s1'], say('a report'));
    await vi.runAllTimersAsync();

    expect(told.filter((line) => !line.includes('report'))).toEqual([
      'mother: absent',
      'father: absent',
      'mother: present',
      'father: present',
    ]);
    expect(told.at(-1)).toBe('father: present');
  });

  it('leaves a trace when the families cannot be read, and goes on with the next call', async () => {
    const { service, findMany } = setUp([{ parentUserId: 'p1', studentId: 's1' }]);
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    findMany.mockRejectedValueOnce(new Error('the database is down'));
    const tell = vi.fn().mockResolvedValue(undefined);

    service.schedule('t1', ['s1', 's2'], tell, 'attendance');
    service.schedule('t1', ['s1'], tell, 'attendance');
    await vi.runAllTimersAsync();

    expect(logged).toHaveBeenCalledWith(expect.stringContaining('2 pupils'));
    expect(tell).toHaveBeenCalledTimes(1);
  });

  it('stops when the server does', async () => {
    const { service } = setUp([
      { parentUserId: 'p1', studentId: 's1' },
      { parentUserId: 'p2', studentId: 's1' },
    ]);
    const tell = vi.fn().mockResolvedValue(undefined);

    service.schedule('t1', ['s1'], tell);
    await vi.advanceTimersByTimeAsync(0);
    service.onModuleDestroy();
    await vi.runAllTimersAsync();

    expect(tell).toHaveBeenCalledTimes(1);
  });
});
