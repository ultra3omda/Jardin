import { describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { PrismaService } from '../common/prisma/prisma.service';
import { GradeStatisticsService } from './grade-statistics.service';

const CLASS_COUNT = 40;
const MAX_QUERIES = 5;

const user = (role: string) => ({ id: 'someone', tenantId: 'school', role }) as AuthenticatedUser;

/** A school of forty classes, which counts the queries it receives. */
function largeSchool() {
  const answer = <T>(value: T) => vi.fn().mockResolvedValue(value);
  const classes = Array.from({ length: CLASS_COUNT }, (_, n) => ({
    id: `class-${n}`,
    name: `Classe ${n}`,
    students: [{ id: `pupil-${n}` }],
    _count: { students: 1 },
  }));
  const tests = classes.map(({ id }, n) => ({
    classId: id,
    maxScore: 20,
    subject: { id: 'maths', name: 'Mathématiques', coefficient: 4 },
    grades: [{ studentId: `pupil-${n}`, score: 12 }],
  }));
  const term = {
    id: 'term',
    name: 'Trimestre 1',
    schoolYear: '2026-2027',
    startDate: new Date('2026-09-15'),
    endDate: new Date('2026-12-18'),
  };
  const queries = {
    tenant: { findUnique: answer({ timezone: 'Africa/Tunis' }) },
    gradePeriod: { findMany: answer([term]) },
    class: { findMany: answer(classes) },
    classTeacher: {
      findMany: answer(classes.map((klass) => ({ subject: 'Mathématiques', class: klass }))),
    },
    evaluation: { findMany: answer(tests) },
  };
  const countQueries = () =>
    Object.values(queries)
      .flatMap((model) => Object.values(model))
      .reduce((total, query) => total + query.mock.calls.length, 0);
  return {
    service: new GradeStatisticsService(queries as unknown as PrismaService),
    countQueries,
  };
}

describe('GradeStatisticsService', () => {
  it('reads the figures of a large school with a handful of queries', async () => {
    const { service, countQueries } = largeSchool();

    const rows = await service.forDirection(user('SCHOOL_ADMIN'));

    expect(rows).toHaveLength(CLASS_COUNT);
    expect(rows.every((row) => row.overall === 12)).toBe(true);
    expect(countQueries()).toBeLessThanOrEqual(MAX_QUERIES);
  });

  it('does the same for a teacher in charge of many classes', async () => {
    const { service, countQueries } = largeSchool();

    const rows = await service.forTeacher(user('TEACHER'));

    expect(rows).toHaveLength(CLASS_COUNT);
    expect(rows.every((row) => row.average === 12 && row.doneCount === 1)).toBe(true);
    expect(countQueries()).toBeLessThanOrEqual(MAX_QUERIES);
  });
});
