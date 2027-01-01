import { matchesSearch } from '@ecole-saas/shared';
import { NotFoundException } from '@nestjs/common';
import { UserRole, type Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { isHrAdmin } from './hr-access';
import { REFUSAL } from './hr-refusals';

type Db = Pick<Prisma.TransactionClient, 'user'>;

/** What a contract, a leave or a payslip says of its employee, who may have left since. */
export const EMPLOYEE = {
  select: { firstName: true, lastName: true, role: true, deletedAt: true, hasAccess: true },
} as const satisfies { select: Prisma.UserSelect };

type Employee = Prisma.UserGetPayload<typeof EMPLOYEE>;

const fullName = ({ firstName, lastName }: Pick<Employee, 'firstName' | 'lastName'>): string =>
  `${firstName} ${lastName}`.trim();

export function employeeFields(employee: Employee): {
  employeeName: string;
  employeeActive: boolean;
  employeeHasAccess: boolean;
} {
  return {
    employeeName: fullName(employee),
    employeeActive: employee.deletedAt === null,
    employeeHasAccess: employee.hasAccess,
  };
}

export const ON_THE_PAYROLL = [UserRole.TEACHER, UserRole.STAFF];

/** Refuses who has no contract with the school: a parent, or somebody of another school. */
export function assertEmployee(
  db: Db,
  tenantId: string,
  userId: string,
  among: Prisma.UserWhereInput = {},
): Promise<void> {
  return assertOneOf(db, { role: { in: ON_THE_PAYROLL }, ...among, id: userId, tenantId });
}

/** The same, with those who run the school: they take leave too. */
export function assertMayTakeLeave(db: Db, tenantId: string, userId: string): Promise<void> {
  const role = { in: [...ON_THE_PAYROLL, UserRole.SCHOOL_ADMIN] };
  return assertOneOf(db, { role, id: userId, tenantId });
}

async function assertOneOf(db: Db, where: Prisma.UserWhereInput): Promise<void> {
  const employee = await db.user.findFirst({ where, select: { id: true } });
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
  const found = people.filter((person) => matchesSearch(fullName(person), search));
  return { userId: { in: found.map(({ id }) => id) } };
}
