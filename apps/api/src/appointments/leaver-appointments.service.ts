import { Injectable } from '@nestjs/common';
import { AppointmentStatus, type Prisma } from '@prisma/client';

import { type Actor, AppointmentChanges } from './appointment-changes.service';
import { AppointmentNotices } from './appointment-notices.service';
import { REACHED_FROM } from './appointment-rules';
import { type AppointmentRow, AppointmentViews, WITH_SLOT } from './appointment-views.service';

const { CANCELLED } = AppointmentStatus;

/** Somebody who leaves the school keeps no appointment, whichever side they were on. */
@Injectable()
export class LeaverAppointments {
  constructor(
    private readonly changes: AppointmentChanges,
    private readonly views: AppointmentViews,
    private readonly notices: AppointmentNotices,
  ) {}

  /** Cancels those to come, in the transaction that closes the account. */
  async cancelAll(
    tx: Prisma.TransactionClient,
    leaver: Pick<Actor, 'id' | 'tenantId'>,
    actor: Actor,
  ): Promise<AppointmentRow[]> {
    if (!leaver.tenantId) return [];
    const toCome = await tx.appointment.findMany({
      where: {
        tenantId: leaver.tenantId,
        status: { in: REACHED_FROM[CANCELLED] },
        slot: { startsAt: { gt: new Date() } },
        OR: [{ parentUserId: leaver.id }, { slot: { staffUserId: leaver.id } }],
      },
      include: WITH_SLOT,
      orderBy: { slot: { startsAt: 'asc' } },
    });
    const cancelled: AppointmentRow[] = [];
    for (const row of toCome) {
      if (await this.changes.become(tx, CANCELLED, row, actor)) {
        cancelled.push({ ...row, status: CANCELLED });
      }
    }
    return cancelled;
  }

  /** Once the account is closed: those who were to meet its owner may be on their way. */
  async tell(cancelled: AppointmentRow[], actor: Actor): Promise<void> {
    if (cancelled.length === 0) return;
    for (const appointment of await this.views.of(cancelled, actor)) {
      this.notices.tell(appointment, actor);
    }
  }
}
