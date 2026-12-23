import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service';
import { AuditTrailService, describeChanges } from './audit-trail.service';

const ACTOR = { id: 'user-1', tenantId: 'tenant-1' };

function buildDb() {
  const create = vi.fn(async (args: { data: Record<string, unknown> }) => args.data);
  return { create, client: { auditLog: { create } } as unknown as PrismaService };
}

describe('AuditTrailService', () => {
  it('records who did what, where and from which address', async () => {
    const db = buildDb();
    const trail = new AuditTrailService(db.client);

    await trail.record(
      { action: 'grade.updated', resource: 'grade', metadata: { gradeId: 'g1' } },
      ACTOR,
      {
        ip: '203.0.113.7',
        userAgent: 'Firefox',
      },
    );

    expect(db.create).toHaveBeenCalledTimes(1);
    expect(db.create.mock.calls[0][0].data).toMatchObject({
      action: 'grade.updated',
      resource: 'grade',
      metadata: { gradeId: 'g1' },
      userId: 'user-1',
      tenantId: 'tenant-1',
      ip: '203.0.113.7',
      userAgent: 'Firefox',
    });
  });

  it('writes through the caller transaction when one is given', async () => {
    const outside = buildDb();
    const transaction = buildDb();
    const trail = new AuditTrailService(outside.client);

    await trail.record(
      { action: 'grade.deleted', resource: 'grade' },
      ACTOR,
      {},
      transaction.client,
    );

    expect(transaction.create).toHaveBeenCalledTimes(1);
    expect(outside.create).not.toHaveBeenCalled();
  });

  it('lets a failure reach the caller, so the action is not kept without its trace', async () => {
    const db = buildDb();
    db.create.mockRejectedValueOnce(new Error('disk full'));

    await expect(
      new AuditTrailService(db.client).record(
        { action: 'grade.updated', resource: 'grade' },
        ACTOR,
      ),
    ).rejects.toThrow('disk full');
  });
});

describe('describeChanges', () => {
  const before = {
    title: 'Contrôle 1',
    amount: new Prisma.Decimal('250.500'),
    dueDate: new Date('2026-12-01T00:00:00Z'),
    medicalNotes: 'Asthme',
    note: null as string | null,
  };

  it('keeps the old and new value of the fields that really changed', () => {
    const changes = describeChanges(
      before,
      { title: 'Contrôle 2', amount: new Prisma.Decimal('300'), dueDate: before.dueDate },
      { show: ['title', 'amount', 'dueDate'] },
    );

    expect(changes).toEqual({
      fields: ['title', 'amount'],
      values: {
        title: { from: 'Contrôle 1', to: 'Contrôle 2' },
        amount: { from: '250.5', to: '300' },
      },
    });
  });

  it('names a sensitive field without its content', () => {
    const changes = describeChanges(
      before,
      { medicalNotes: 'Asthme, allergie aux arachides' },
      { show: ['title'], hide: ['medicalNotes'] },
    );

    expect(changes.fields).toEqual(['medicalNotes']);
    expect(JSON.stringify(changes)).not.toContain('arachides');
    expect(JSON.stringify(changes)).not.toContain('Asthme');
  });

  it('sees a value being erased or set for the first time', () => {
    expect(describeChanges(before, { note: 'à revoir' }, { show: ['note'] }).values).toEqual({
      note: { from: null, to: 'à revoir' },
    });
    expect(
      describeChanges({ note: 'à revoir' as string | null }, { note: null }, { show: ['note'] })
        .values,
    ).toEqual({ note: { from: 'à revoir', to: null } });
  });

  it('ignores a field the caller did not send', () => {
    expect(
      describeChanges(before, { title: undefined }, { show: ['title', 'amount'] }).fields,
    ).toEqual([]);
  });

  it('compares dates and amounts by value', () => {
    const same = describeChanges(
      before,
      { amount: new Prisma.Decimal('250.5'), dueDate: new Date('2026-12-01T00:00:00Z') },
      { show: ['amount', 'dueDate'] },
    );

    expect(same.fields).toEqual([]);
  });
});
