import { currentSchoolYear, DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';
import { type Prisma, TenantType, UserRole } from '@prisma/client';

import { type Child, childrenOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { PrismaService } from '../common/prisma/prisma.service';
import { CURRENT_STUDENT } from '../students/student-roster';

/** Whom the figures of a person are about, and when: no figure goes beyond it. */
export interface DashboardScope {
  userId: string;
  role: UserRole;
  tenantId: string;
  timeZone: string;
  /** The day it is at the school, `YYYY-MM-DD`. */
  today: string;
  schoolYear: string;
  /** False in a school that is only a nursery: it gives no grades. */
  hasGrades: boolean;
  /** Nursery classes keep a journal and plan activities; a mixed school has some. */
  hasNursery: boolean;
  /** The classes of a teacher this school year; null for everyone else. */
  classIds: string[] | null;
  /** The children of a parent; null for everyone else. */
  children: Child[] | null;
}

async function classesOfTeacher(
  prisma: PrismaService,
  tenantId: string,
  teacherUserId: string,
  schoolYear: string,
): Promise<string[]> {
  const assignments = await prisma.classTeacher.findMany({
    where: { tenantId, teacherUserId, class: { schoolYear, deletedAt: null } },
    select: { classId: true },
  });
  return [...new Set(assignments.map(({ classId }) => classId))];
}

export async function openScope(
  prisma: PrismaService,
  { id: userId, role }: AuthenticatedUser,
  tenantId: string,
): Promise<DashboardScope> {
  const school = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { timezone: true, type: true },
  });
  const timeZone = school?.timezone ?? DEFAULT_TIME_ZONE;
  const now = new Date();
  const schoolYear = currentSchoolYear(timeZone, now);
  return {
    userId,
    role,
    tenantId,
    timeZone,
    today: isoDateIn(timeZone, now),
    schoolYear,
    hasGrades: school?.type !== TenantType.KINDERGARTEN,
    hasNursery: school?.type !== TenantType.PRIMARY_SCHOOL,
    classIds:
      role === UserRole.TEACHER
        ? await classesOfTeacher(prisma, tenantId, userId, schoolYear)
        : null,
    children: role === UserRole.PARENT ? await childrenOf(prisma, tenantId, userId) : null,
  };
}

export const idsOf = (children: readonly Child[]): string[] => children.map(({ id }) => id);

/** The pupils of today that this person is in charge of. */
export function pupilsIn({
  tenantId,
  classIds,
  children,
}: DashboardScope): Prisma.StudentWhereInput {
  return {
    tenantId,
    ...CURRENT_STUDENT,
    ...(classIds ? { classId: { in: classIds } } : {}),
    ...(children ? { id: { in: idsOf(children) } } : {}),
  };
}
