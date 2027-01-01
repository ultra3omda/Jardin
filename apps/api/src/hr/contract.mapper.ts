import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import { schoolOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { EmploymentContractResponseDto } from './dto/employment-contract.dto';
import { EMPLOYEE, employeeFields } from './employee';
import { isHrAdmin } from './hr-access';
import { REFUSAL } from './hr-refusals';
import { schoolDay } from './school-days';

/** Its changes of salary, the oldest first. */
export const SALARY_STEPS = {
  orderBy: { effectiveOn: 'asc' },
} satisfies Prisma.EmploymentContract$salaryStepsArgs;

export const CONTRACT_PARTS = {
  employee: EMPLOYEE,
  salarySteps: SALARY_STEPS,
} satisfies Prisma.EmploymentContractInclude;

export type ContractRow = Prisma.EmploymentContractGetPayload<{ include: typeof CONTRACT_PARTS }>;

/** Kept in the trace of a change with both values; the notes are only named. */
export const TRACED = [
  'type',
  'status',
  'startDate',
  'endDate',
  'baseSalary',
  'payBasis',
  'weeklyHours',
  'fixedTermReason',
  'trialEndDate',
  'trialRenewedUntil',
  'endedOn',
  'endReason',
] as const;
export type Terms = Pick<ContractRow, (typeof TRACED)[number] | 'notes'>;

/** Those who change the same contract wait for each other. */
export const contractTurn = (id: string): string => `contract:${id}`;

/** Employees only reach their own contracts. */
export async function findContract(
  db: Pick<Prisma.TransactionClient, 'employmentContract'>,
  id: string,
  user: AuthenticatedUser,
): Promise<ContractRow> {
  const row = await db.employmentContract.findFirst({
    where: {
      id,
      tenantId: schoolOf(user),
      deletedAt: null,
      ...(isHrAdmin(user) ? {} : { userId: user.id }),
    },
    include: CONTRACT_PARTS,
  });
  if (!row) throw new NotFoundException(REFUSAL.CONTRACT_NOT_FOUND);
  return row;
}

/** A whole contract, for the trace of its first or its last day. */
export const termsOf = (row: Omit<Terms, 'notes'>) => ({
  ...legalTermsOf(row),
  type: row.type,
  status: row.status,
  startDate: row.startDate.toISOString(),
  endDate: row.endDate?.toISOString() ?? null,
  baseSalary: row.baseSalary.toString(),
  weeklyHours: row.weeklyHours,
});

const dayIn = (column: Date | null): string | null => column && fromDateColumn(column);

/** What the law asks, as the clients read it: the days are days, without a time. */
export const legalTermsOf = (row: Omit<Terms, 'notes'>) => ({
  payBasis: row.payBasis,
  fixedTermReason: row.fixedTermReason,
  trialEndDate: dayIn(row.trialEndDate),
  trialRenewedUntil: dayIn(row.trialRenewedUntil),
  endedOn: dayIn(row.endedOn),
  endReason: row.endReason,
});

/** A departure that is only planned is for the direction to announce, like a raise. */
export function toldToEmployee<T extends Pick<ContractRow, 'endedOn' | 'endReason'>>(
  row: T,
  timeZone: string,
): T {
  const isPlanned = row.endedOn !== null && row.endedOn > schoolDay(new Date(), timeZone);
  return isPlanned ? { ...row, endedOn: null, endReason: null } : row;
}

type StepRow = ContractRow['salarySteps'][number];

/** As the clients and the calculations read it: a day, and an amount in text. */
export const toSalaryStep = ({ id, effectiveOn, baseSalary }: StepRow) => ({
  id,
  effectiveOn: fromDateColumn(effectiveOn),
  baseSalary: baseSalary.toString(),
});

/** What its employee may read: a raise that is only planned is for the direction to announce. */
export function stepsInForce(steps: readonly StepRow[], timeZone: string): StepRow[] {
  const today = schoolDay(new Date(), timeZone);
  return steps.filter(({ effectiveOn }) => effectiveOn <= today);
}

export function toContractResponse(
  row: ContractRow,
  user: AuthenticatedUser,
  timeZone: string,
): EmploymentContractResponseDto {
  const isForDirection = isHrAdmin(user);
  const steps = isForDirection ? row.salarySteps : stepsInForce(row.salarySteps, timeZone);
  const day = (date: Date): string => schoolDay(date, timeZone).toISOString();
  return {
    id: row.id,
    userId: row.userId,
    ...employeeFields(row.employee),
    type: row.type,
    status: row.status,
    startDate: day(row.startDate),
    endDate: row.endDate && day(row.endDate),
    baseSalary: row.baseSalary.toString(),
    salarySteps: steps.map(toSalaryStep),
    currency: row.currency,
    weeklyHours: row.weeklyHours,
    ...legalTermsOf(isForDirection ? row : toldToEmployee(row, timeZone)),
    notes: isForDirection ? row.notes : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
