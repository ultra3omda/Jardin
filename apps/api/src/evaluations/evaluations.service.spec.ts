import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { EvaluationsService } from './evaluations.service';

const director = { id: 'director', tenantId: 'school', role: 'SCHOOL_ADMIN' } as AuthenticatedUser;
const teacher = { id: 'teacher', tenantId: 'school', role: 'TEACHER' } as AuthenticatedUser;

const newTest = {
  classId: 'cp-a',
  subjectId: 'maths',
  gradePeriodId: 't1',
  title: 'Contrôle chap. 3',
  date: '2026-10-15',
  maxScore: 20,
};

describe('EvaluationsService.createEvaluation', () => {
  const create = vi.fn();
  let assignment: { id: string } | null;
  let term: { schoolYear: string; isClosed: boolean };
  let service: EvaluationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    assignment = null;
    term = { schoolYear: '2026-2027', isClosed: false };
    create.mockImplementation(({ data }: { data: object }) => Promise.resolve(data));
    service = new EvaluationsService(
      {
        class: { findFirst: () => Promise.resolve({ schoolYear: '2026-2027' }) },
        subject: { findFirst: () => Promise.resolve({ id: 'maths' }) },
        gradePeriod: { findFirst: () => Promise.resolve(term) },
        classTeacher: { findFirst: () => Promise.resolve(assignment) },
        evaluation: { create },
      } as unknown as PrismaService,
      { record: vi.fn() } as unknown as AuditTrailService,
    );
  });

  const refusal = (code: string) => ({ response: { code } });

  it('lets the direction create a test in any class', async () => {
    await expect(service.createEvaluation(newTest, director)).resolves.toMatchObject({
      title: 'Contrôle chap. 3',
      createdById: 'director',
    });
  });

  it('lets a teacher create one only in a class they are assigned to', async () => {
    await expect(service.createEvaluation(newTest, teacher)).rejects.toMatchObject(
      refusal('NOT_ASSIGNED_TO_CLASS'),
    );
    assignment = { id: 'assignment' };
    await expect(service.createEvaluation(newTest, teacher)).resolves.toMatchObject({
      createdById: 'teacher',
    });
  });

  it.each([
    ['a scale of 0', { maxScore: 0 }, {}, 'INVALID_MAX_SCORE'],
    ['a closed term', {}, { isClosed: true }, 'PERIOD_CLOSED'],
    ['a term of another year', {}, { schoolYear: '2025-2026' }, 'PERIOD_YEAR_MISMATCH'],
  ])('refuses %s', async (_case, test, change, code) => {
    term = { ...term, ...change };

    await expect(service.createEvaluation({ ...newTest, ...test }, director)).rejects.toMatchObject(
      refusal(code),
    );
    expect(create).not.toHaveBeenCalled();
  });
});
