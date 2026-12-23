import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { PrismaService } from '../common/prisma/prisma.service';
import { cappedTake } from '../common/prisma/tenant.extension';
import { STUDENT_DIRECTORY_LIMIT, StudentDirectoryService } from './student-directory.service';

/**
 * The rules that need a volume or a state the e2e spec does not build. Roles,
 * isolation, filters and the shape of the answer: test/students-directory.e2e-spec.ts.
 */

const direction: AuthenticatedUser = {
  id: 'u_admin',
  email: 'direction@school.test',
  tenantId: 't1',
  role: UserRole.SCHOOL_ADMIN,
};

/** A school of `size` pupils, read through the same row cap as the real tenant guard. */
function schoolOf(size: number): PrismaService {
  const rows = Array.from({ length: size }, (_, i) => ({
    id: `stu_${i}`,
    firstName: `First${i}`,
    lastName: 'Last',
    classId: null,
    classroom: 'CP-A',
    photoUrl: null,
    class: null,
  }));
  const findMany = async ({ skip = 0, take }: { skip?: number; take: number }) =>
    rows.slice(skip, skip + cappedTake(take));
  return { student: { findMany } } as unknown as PrismaService;
}

describe('StudentDirectoryService', () => {
  it('returns everybody, unflagged, when the school is exactly at the limit', async () => {
    const service = new StudentDirectoryService(schoolOf(STUDENT_DIRECTORY_LIMIT));

    const res = await service.list({}, direction);

    expect(res.total).toBe(STUDENT_DIRECTORY_LIMIT);
    expect(res).not.toHaveProperty('truncated');
  });

  it('stops at the limit and says so when the school is bigger', async () => {
    const service = new StudentDirectoryService(schoolOf(STUDENT_DIRECTORY_LIMIT + 1));

    const res = await service.list({}, direction);

    expect(res.items).toHaveLength(STUDENT_DIRECTORY_LIMIT);
    expect(res.total).toBe(STUDENT_DIRECTORY_LIMIT);
    expect(res.truncated).toBe(true);
  });

  it('refuses an account that belongs to no school', async () => {
    const service = new StudentDirectoryService(schoolOf(1));

    await expect(service.list({}, { ...direction, tenantId: null })).rejects.toThrow(
      ForbiddenException,
    );
  });
});
