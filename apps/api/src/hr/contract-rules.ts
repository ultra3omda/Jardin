import { isoDateIn } from '@ecole-saas/shared';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ContractType, type EmploymentContract, type Prisma } from '@prisma/client';

import { lastDayOf } from './contract-in-force';
import { REFUSAL } from './hr-refusals';

type Tx = Prisma.TransactionClient;
type Terms = Pick<EmploymentContract, 'type' | 'startDate' | 'endDate'>;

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
