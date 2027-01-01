import { NOTICE_DAYS } from '@ecole-saas/shared';
import { ContractStatus, type Prisma } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';

/**
 * The contracts whose trial period or term ends soon, with no end decided yet: what `deadlineOf`
 * of `@ecole-saas/shared` says of each, asked of the database.
 */
export function dueSoon(today: string): Prisma.EmploymentContractWhereInput {
  const from = toDateColumn(today);
  const until = toDateColumn(today);
  until.setUTCDate(until.getUTCDate() + NOTICE_DAYS);
  const soon = { gte: from, lte: until };
  return {
    status: ContractStatus.ACTIVE,
    endedOn: null,
    deletedAt: null,
    OR: [
      { trialRenewedUntil: soon },
      { trialRenewedUntil: null, trialEndDate: soon },
      { endDate: soon },
    ],
  };
}
