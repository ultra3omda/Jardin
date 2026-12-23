import { NotFoundException } from '@nestjs/common';
import { UserRole, type Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { matchesName } from '../students/student-name-search';
import { isHrAdmin } from './hr-access';
import { REFUSAL } from './hr-refusals';

type Db = Pick<Prisma.TransactionClient, 'user'>;

/** What a contract, a leave or a payslip says of its employee, who may have left since. */
export const EMPLOYEE = {
  select: { firstName: true, lastName: true, role: true, deletedAt: true },
} as const satisfies { select: Prisma.UserSelect };

type Employee = Prisma.UserGetPayload<typeof EMPLOYEE>;

const fullName = ({ firstName, lastName }: Pick<Employee, 'firstName' | 'lastName'>): string =>
  `${firstName} ${lastName}`.trim();

export function employeeFields(employee: Employee): {
  employeeName: string;
  employeeActive: boolean;
} {
  return { employeeName: fullName(employee), employeeActive: employee.deletedAt === null };
}

/** Refuses who has no contract with the school: a parent, or somebody of another school. */
export async function assertEmployee(
  db: Db,
  tenantId: string,
  userId: string,
  among: Prisma.UserWhereInput = {},
): Promise<void> {
  const employee = await db.user.findFirst({
    where: {
      role: { in: [UserRole.TEACHER, UserRole.STAFF] },
      ...among,
      id: userId,
      tenantId,
    },
    select: { id: true },
  });
  if (!employee) throw new NotFoundException(REFUSAL.EMPLOYEE_NOT_FOUND);
}

/**
 * Whose entries a list gives. An employee gets their own, whatever they ask for; the direction
 * gets everybody's, or those of the people whose name has the words typed.
 */
export async function employeeFilter(
  db: Db,
  tenantId: string,
  user: AuthenticatedUser,
  query: { userId?: string; search?: string },
): Promise<{ userId?: string | { in: string[] } }> {
  if (!isHrAdmin(user)) return { userId: user.id };
  const search = query.search?.trim();
  if (!search) return query.userId ? { userId: query.userId } : {};

  // Matched here rather than in SQL: ILIKE does not see through accents.
  const people = await db.user.findMany({
    where: {
      tenantId,
      role: { not: UserRole.PARENT },
      ...(query.userId ? { id: query.userId } : {}),
    },
    select: { id: true, firstName: true, lastName: true },
  });
  const found = people.filter((person) => matchesName(fullName(person), search));
  return { userId: { in: found.map(({ id }) => id) } };
}
