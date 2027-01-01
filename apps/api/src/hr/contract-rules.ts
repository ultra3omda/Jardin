import { isoDateIn, needsWeeklyHours, trialProblem } from '@ecole-saas/shared';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ContractType, type EmploymentContract, type Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import { lastDayOf } from './contract-in-force';
import { REFUSAL } from './hr-refusals';

type Tx = Prisma.TransactionClient;
type Terms = Pick<EmploymentContract, 'type' | 'startDate' | 'endDate'>;
type Legal = Pick<
  EmploymentContract,
  'type' | 'payBasis' | 'weeklyHours' | 'startDate' | 'trialEndDate' | 'trialRenewedUntil'
>;

/**
 * Those who write the contracts of the same person wait for each other. Always taken before the
 * turn of one contract.
 */
export const employeeTurn = (tenantId: string, userId: string): string =>
  `contracts-of:${tenantId}:${userId}`;

/** Without its term, the law holds a fixed-term contract for an open-ended one (art. 6-4). */
export function assertHasItsTerm({ type, endDate }: Pick<Terms, 'type' | 'endDate'>): void {
  if (type === ContractType.CDD && !endDate) {
    throw new BadRequestException(REFUSAL.FIXED_TERM_NEEDS_END);
  }
}

/** The law allows a fixed term in three cases, and the contract says which (art. 6-4). */
export function assertHasItsReason({
  type,
  fixedTermReason,
}: Pick<EmploymentContract, 'type' | 'fixedTermReason'>): void {
  if (type === ContractType.CDD && !fixedTermReason) {
    throw new BadRequestException(REFUSAL.FIXED_TERM_NEEDS_REASON);
  }
}

/** Nothing else says how much somebody works part-time, or paid by the hour. */
export function assertHasItsHours(terms: Pick<Legal, 'type' | 'payBasis' | 'weeklyHours'>): void {
  if (needsWeeklyHours(terms) && terms.weeklyHours === null) {
    throw new BadRequestException(REFUSAL.CONTRACT_NEEDS_HOURS);
  }
}

/** A trial period lasts six months at most, renewed once, and never in a fixed term. */
export function assertTrial(
  { type, startDate, trialEndDate, trialRenewedUntil }: Omit<Legal, 'payBasis' | 'weeklyHours'>,
  timeZone: string,
): void {
  const problem = trialProblem({
    type,
    startDate: isoDateIn(timeZone, startDate),
    trialEndDate: trialEndDate && fromDateColumn(trialEndDate),
    trialRenewedUntil: trialRenewedUntil && fromDateColumn(trialRenewedUntil),
  });
  if (problem) throw new BadRequestException(REFUSAL[problem.code]);
}

/**
 * One contract at a time for each person: with two, a month would be paid from one of them
 * alone. To call once it is the turn of the person.
 */
export async function assertNoOther(
  tx: Tx,
  { id, tenantId, userId }: { id?: string; tenantId: string; userId: string },
  { startDate, endDate }: Pick<Terms, 'startDate' | 'endDate'>,
  timeZone: string,
): Promise<void> {
  const others = await tx.employmentContract.findMany({
    where: { tenantId, userId, deletedAt: null, ...(id && { id: { not: id } }) },
  });
  const first = isoDateIn(timeZone, startDate);
  const last = endDate && isoDateIn(timeZone, endDate);
  const isTaken = others.some((other) => {
    const end = lastDayOf(other, timeZone);
    return (!last || isoDateIn(timeZone, other.startDate) <= last) && (!end || end >= first);
  });
  if (isTaken) throw new ConflictException(REFUSAL.CONTRACT_OVERLAP);
}

/** A change of salary before the first day would hide the salary the contract starts with. */
export function assertStartsBeforeChanges(
  startDate: Date,
  steps: readonly { effectiveOn: Date }[],
): void {
  if (steps.some(({ effectiveOn }) => effectiveOn <= startDate)) {
    throw new BadRequestException(REFUSAL.SALARY_CHANGE_BEFORE_START);
  }
}
