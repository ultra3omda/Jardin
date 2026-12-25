import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { TenantContextService } from '../common/tenant/tenant-context.service';
import type { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { GradesService } from './grades.service';

const director = { id: 'director', tenantId: 'school', role: 'SCHOOL_ADMIN' } as AuthenticatedUser;

const evaluation = {
  id: 'test',
  tenantId: 'school',
  classId: 'cp-a',
  subjectId: 'maths',
  gradePeriodId: 't1',
  maxScore: 20,
};

const gradeOf = (score: number) => ({
  id: 'grade',
  evaluationId: 'test',
  studentId: 'lina',
  score,
});

describe('GradesService', () => {
  const fanoutGrade = vi.fn();
  const record = vi.fn();
  const upsert = vi.fn();
  let existing: ReturnType<typeof gradeOf> | null;
  let isClosed: boolean;
  let detached: Promise<unknown>[];
  let service: GradesService;

  beforeEach(() => {
    vi.clearAllMocks();
    existing = null;
    isClosed = false;
    detached = [];
    upsert.mockImplementation(({ create }: { create: { score: number } }) =>
      Promise.resolve(gradeOf(create.score)),
    );
    const prisma = {
      evaluation: {
        findFirst: () => Promise.resolve({ ...evaluation, gradePeriod: { isClosed } }),
      },
      student: {
        findFirst: () =>
          Promise.resolve({ classId: 'cp-a', firstName: 'Lina', lastName: 'Exemple' }),
      },
      subject: { findFirst: () => Promise.resolve({ name: 'Mathématiques' }) },
      gradePeriod: { findFirst: () => Promise.resolve({ name: 'Trimestre 1' }) },
      parentStudent: {
        findMany: () => Promise.resolve([{ parentUserId: 'mother' }, { parentUserId: 'father' }]),
      },
      grade: {
        findFirst: () => Promise.resolve(existing),
        upsert,
        delete: () => Promise.resolve(existing),
      },
      $transaction: (work: (tx: unknown) => unknown) => work(prisma),
    };
    service = new GradesService(
      prisma as unknown as PrismaService,
      { fanoutGrade } as unknown as NotificationFanoutService,
      {
        runDetached: (work: () => Promise<unknown>) => detached.push(work()),
      } as unknown as TenantContextService,
      { record } as unknown as AuditTrailService,
    );
  });

  const save = async (score: number) => {
    const saved = await service.save('test', { studentId: 'lina', score }, director);
    await Promise.all(detached);
    return saved;
  };

  it.each([
    ['a new grade', null, false],
    ['a corrected grade, which is not a second one', gradeOf(12), true],
    ['a zero that was corrected', gradeOf(0), true],
  ])('tells every parent about %s', async (_what, before, isCorrection) => {
    existing = before;

    await save(15);

    expect(fanoutGrade.mock.calls).toEqual([
      ['school', 'mother', 'Lina Exemple', 'Mathématiques', 'Trimestre 1', isCorrection],
      ['school', 'father', 'Lina Exemple', 'Mathématiques', 'Trimestre 1', isCorrection],
    ]);
  });

  it('tells nobody that a grade was taken back', async () => {
    existing = gradeOf(15);

    await service.remove('test', 'lina', director);
    await Promise.all(detached);

    expect(record).toHaveBeenCalledTimes(1);
    expect(fanoutGrade).not.toHaveBeenCalled();
  });

  it('writes nothing and tells nobody when the grade is saved again unchanged', async () => {
    existing = gradeOf(15);

    expect(await save(15)).toMatchObject({ score: 15 });

    expect(upsert).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
    expect(fanoutGrade).not.toHaveBeenCalled();
  });

  it.each([-1, 20.5, 25])('refuses %s on a test marked out of 20', async (score) => {
    await expect(save(score)).rejects.toBeInstanceOf(BadRequestException);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('refuses a grade in a closed term', async () => {
    isClosed = true;

    await expect(save(12)).rejects.toMatchObject({ response: { code: 'PERIOD_CLOSED' } });
    expect(upsert).not.toHaveBeenCalled();
  });
});
