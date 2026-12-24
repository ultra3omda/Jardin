import { isoDateIn } from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

type Db = Pick<Prisma.TransactionClient, 'tenant'>;

/** The time zone a school lives in. */
export async function timeZoneOf(db: Db, tenantId: string): Promise<string> {
  const { timezone } = await db.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return timezone;
}

/** The day it is at the school, whatever the clock of the server says. */
export async function todayAt(db: Db, tenantId: string): Promise<string> {
  return isoDateIn(await timeZoneOf(db, tenantId));
}

/** What happened on a day is written once the day has come: parents are told of it at once. */
export async function refuseDayToCome(db: Db, tenantId: string, day: string): Promise<void> {
  if (day <= (await todayAt(db, tenantId))) return;
  throw new BadRequestException({
    code: 'DAY_TO_COME',
    message: "Ce jour n'est pas encore arrivé : choisissez aujourd'hui ou un jour passé.",
  });
}
