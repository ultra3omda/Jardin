import { isLeaveTooFar } from '@ecole-saas/shared';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { LeaveStatus, type LeaveRequest, type Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import { REFUSAL } from './hr-refusals';

type Leave = Pick<LeaveRequest, 'tenantId' | 'userId' | 'startDate' | 'endDate'> & { id?: string };

/** Those who write the leave of the same person wait for each other. */
export const leaveTurn = (tenantId: string, userId: string): string =>
  `leave-of:${tenantId}:${userId}`;

/** Refuses what can only be a date typed wrong. */
export function assertWithinReach(start: Date, end: Date, today: string): void {
  if (isLeaveTooFar(fromDateColumn(start), fromDateColumn(end), today)) {
    throw new BadRequestException(REFUSAL.LEAVE_DAYS_TOO_FAR);
  }
}

/**
 * A person is away once: a day asked for, or accepted, cannot be in another leave. To call once
 * it is the turn of the person. To accept one, only those already accepted stand in the way.
 */
export async function assertDaysAreFree(
  tx: Prisma.TransactionClient,
  { id, tenantId, userId, startDate, endDate }: Leave,
  taken: readonly LeaveStatus[] = [LeaveStatus.PENDING, LeaveStatus.APPROVED],
): Promise<void> {
  const other = await tx.leaveRequest.findFirst({
    where: {
      tenantId,
      userId,
      deletedAt: null,
      ...(id && { id: { not: id } }),
      status: { in: [...taken] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
    select: { id: true },
  });
  if (other) throw new ConflictException(REFUSAL.LEAVE_OVERLAP);
}
