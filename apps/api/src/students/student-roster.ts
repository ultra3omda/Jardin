import { type Prisma, StudentStatus } from '@prisma/client';

/** A pupil of the school today: neither gone (graduated, left) nor archived. */
export const CURRENT_STUDENT = {
  status: StudentStatus.ACTIVE,
  deletedAt: null,
} as const satisfies Prisma.StudentWhereInput;

/**
 * The pupils of one class, and the only definition of a roster: attendance,
 * grades, homework and head counts all start from it. A pupil belongs to a class
 * by its id. The `classroom` text is a copy of the class name kept for display:
 * it never selects anybody, because two school years share the same names.
 */
export function rosterOf(tenantId: string, classId: string): Prisma.StudentWhereInput {
  return { tenantId, classId, ...CURRENT_STUDENT };
}
