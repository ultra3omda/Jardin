import { isoDateIn } from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';
import type { FeeType, Prisma } from '@prisma/client';

import type { AssignFeeDto } from './dto/assign-fee.dto';
import { type FeeSchedule, firstDueDateAfter, scheduleOf } from './fee-schedule';

const YYYY = 4;

/** What a pupil of this school would owe, counted from the day it is there and in its language. */
export async function planSchedule(
  db: Pick<Prisma.TransactionClient, 'tenant'>,
  fee: FeeType,
  { amount, advanceAmount, installments, firstDueDate }: AssignFeeDto,
): Promise<FeeSchedule> {
  const { timezone, locale } = await db.tenant.findUniqueOrThrow({
    where: { id: fee.tenantId },
    select: { timezone: true, locale: true },
  });
  const today = isoDateIn(timezone);
  if (firstDueDate) assertWithinAYear(firstDueDate, today);
  return scheduleOf({
    recurrence: fee.recurrence,
    amount: amount ?? fee.defaultAmount.toNumber(),
    advance: advanceAmount ?? 0,
    installments,
    firstDueDate: firstDueDate ?? firstDueDateAfter(today),
    today,
    locale,
  });
}

/** A year typed wrong would put the instalments where nobody looks for them. */
function assertWithinAYear(day: string, today: string): void {
  if (day >= sameDayIn(-1, today) && day <= sameDayIn(1, today)) return;
  throw new BadRequestException({
    code: 'FEE_DUE_DATE_TOO_FAR',
    message: "La première échéance doit être à moins d'un an d'aujourd'hui.",
  });
}

const sameDayIn = (years: number, day: string): string =>
  `${Number(day.slice(0, YYYY)) + years}${day.slice(YYYY)}`;
